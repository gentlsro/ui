import type { Type } from 'arktype'
import type { z } from 'zod'
import { toRaw } from 'vue'

export type SchemaType = Type | z.ZodType

export function isZodSchema(schema: SchemaType): schema is z.ZodType {
  const raw = toRaw(schema)

  return typeof raw !== 'function' && '_zod' in raw && 'safeParse' in raw
}

export function isArkTypeSchema(schema: SchemaType): schema is Type {
  return typeof schema === 'function' && 'internal' in toRaw(schema)
}

// Inspect input shapes without parsing sample data or executing refinements.
// A preprocessor has no input shape, so use the schema after preprocessing.
function pipeInput(schema: z.ZodPipe) {
  return (schema.in._zod.def.type === 'transform' ? schema.out : schema.in) as z.ZodType
}

function unwrap(schema: z.ZodType, preservePreprocess = false): z.ZodType {
  const input = toRaw(schema)
  switch (input.type) {
    case 'pipe':
      if (preservePreprocess && (input as z.ZodPipe).in._zod.def.type === 'transform') {
        return input
      }

      return unwrap(pipeInput(input as z.ZodPipe), preservePreprocess)
    case 'lazy':
    case 'optional':
    case 'nullable':
    case 'default':
    case 'prefault':
    case 'nonoptional':
    case 'readonly':
    case 'catch':
      return unwrap((input as z.ZodOptional<z.ZodType>).unwrap(), preservePreprocess)
    default:
      return input
  }
}

// A literal key supplied by a state record is one segment, even if it contains dots.
function zodFields(schema: z.ZodType, key: string): z.ZodType[] {
  const input = unwrap(schema)
  switch (input.type) {
    case 'union':
      return (input as z.ZodUnion).options.flatMap(option => zodFields(option as z.ZodType, key))
    case 'intersection': {
      const { left, right } = (input as z.ZodIntersection).def

      return [...zodFields(left as z.ZodType, key), ...zodFields(right as z.ZodType, key)]
    }
    case 'object': {
      const shape = (input as z.ZodObject).shape

      return Object.hasOwn(shape, key) ? [shape[key] as z.ZodType] : []
    }
    case 'record': {
      const record = input as z.ZodRecord
      const keys = record.keyType._zod.values

      return !keys || keys.has(key) || (String(Number(key)) === key && keys.has(Number(key)))
        ? [record.valueType as z.ZodType]
        : []
    }
    case 'array':
      return /^\d+$/.test(key) ? [(input as z.ZodArray).element as z.ZodType] : []
    default:
      return []
  }
}

function requiresKey(field: z.ZodType): boolean {
  const input = toRaw(field)
  if (input.type === 'pipe') {
    return requiresKey(pipeInput(input as z.ZodPipe))
  }

  // Zod 4 distinguishes an absent object key from an explicit undefined.
  return input._zod.optin === undefined
}

// Preserve each operator while walking the path. An intersection requires
// every constraint to pass, so a single mandatory branch makes the key mandatory.
function zodRequired(schema: z.ZodType, segments: string[]): boolean | undefined {
  const input = unwrap(schema)
  if (input.type === 'union' || input.type === 'intersection') {
    const branches = input.type === 'union'
      ? (input as z.ZodUnion).options
      : [(input as z.ZodIntersection).def.left, (input as z.ZodIntersection).def.right]
    const markers = branches.map(branch => zodRequired(branch as z.ZodType, segments))
      .filter(marker => marker !== undefined)

    if (!markers.length) {
      return undefined
    }

    return input.type === 'intersection' ? markers.some(Boolean) : markers.every(Boolean)
  }

  const field = zodFields(input, segments[0]!)[0]
  if (!field) {
    return undefined
  }
  if (segments.length > 1) {
    return zodRequired(field, segments.slice(1))
  }
  if (input.type === 'record') {
    const record = input as z.ZodRecord
    if (!record.keyType._zod.values || record.def.partial) {
      return false
    }
  }

  return requiresKey(field)
}

type ArkInput = {
  branches: ArkInput[]
  proto?: Function
  basis?: { proto?: Function }
  overlaps: (other: string) => boolean
  structure?: {
    propsByKey?: Record<string, { required: boolean, value: ArkInput }>
    sequence?: { prefix?: ArkInput[], variadic?: ArkInput }
    index?: { value: ArkInput }[]
  }
}

function arkFields(schema: ArkInput, key: string) {
  return schema.branches.flatMap(({ structure }) => {
    const props = structure?.propsByKey
    if (props && Object.hasOwn(props, key)) {
      return [props[key]!]
    }
    if (structure?.sequence && /^\d+$/.test(key)) {
      const value = structure.sequence.prefix?.[Number(key)] ?? structure.sequence.variadic

      return value ? [{ required: true, value }] : []
    }

    return structure?.index?.map(({ value }) => ({ required: false, value })) ?? []
  })
}

/** Undefined means this schema does not declare the requested path. */
export function fieldRequired(schema: SchemaType, path: string): boolean | undefined {
  const segments = path.split('.')
  if (isZodSchema(schema)) {
    return zodRequired(schema, segments)
  }

  if (isArkTypeSchema(schema)) {
    let fields = [{ required: true, value: toRaw(schema).in.internal as unknown as ArkInput }]
    for (const key of segments) {
      fields = fields.flatMap(({ value }) => arkFields(value, key))
    }

    return fields.length ? fields.every(field => field.required) : undefined
  }

  return (schema as { isFieldRequired?: (key: string) => boolean }).isFieldRequired?.(path)
}

function zodAcceptsCallback(schema: z.ZodType, root: boolean): boolean {
  const input = unwrap(schema, !root)
  switch (input.type) {
    // Preprocessors can accept arbitrary data, including callbacks.
    case 'pipe':
    case 'function':
      return true
    case 'union':
      return (input as z.ZodUnion).options.some(option => zodAcceptsCallback(option as z.ZodType, root))
    case 'intersection': {
      const { left, right } = (input as z.ZodIntersection).def

      return zodAcceptsCallback(left as z.ZodType, false) && zodAcceptsCallback(right as z.ZodType, false)
    }
    case 'custom': {
      const constructor = input._zod.bag.Class

      return constructor ? constructor === Function : !root
    }
    case 'unknown':
    case 'any':
      return !root
    default:
      return false
  }
}

// A root function conventionally supplies the whole model. For ambiguous
// fields (unknown/custom), preserve callable data unless explicitly wrapped.
export function isStateGetter(schema: SchemaType, key?: string): boolean {
  if (isZodSchema(schema)) {
    const fields = key === undefined ? [schema] : zodFields(schema, key)

    return fields.length > 0 && fields.every(field => !zodAcceptsCallback(field, key === undefined))
  }

  if (isArkTypeSchema(schema)) {
    const input = toRaw(schema).in.internal as unknown as ArkInput
    if (key === undefined) {
      return !input.branches.some(branch => branch.proto === Function || branch.basis?.proto === Function)
    }
    const fields = arkFields(input, key)

    return fields.length > 0 && fields.every(({ value }) => value.branches.every(branch =>
      branch.basis?.proto !== Function && (!!branch.structure || !branch.overlaps('Function'))))
  }

  return key === undefined
}
