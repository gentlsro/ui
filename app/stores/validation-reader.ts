import type { MaybeRef, MaybeRefOrGetter, Ref } from 'vue'
import { toRaw, unref } from 'vue'
import { injectLocal } from '@vueuse/core'
import { generateUUID } from '#layers/utilities/shared/utils/generate-uuid'
import { injectValidationStore, useValidationStore } from './validation.store'
import { fieldRequired } from '../validation/schema'
import type { SchemaType } from '../functions/is-field-required'

export type ExtendedError = {
  error: unknown
  $path: string
  $schema: SchemaType
  $message: string
  $componentName?: string
}

// Vue unwraps refs on record properties. Getters are shorthand only at
// the top level, where we can distinguish them from callback fields.
export type ValidationField<T> = MaybeRef<T> | (T extends Date | Blob | Function | readonly unknown[]
  ? never
  : T extends object ? { [K in keyof T]: ValidationField<T[K]> } : never)

export type ValidationOptions<Schema, Input> = {
  state?: MaybeRefOrGetter<Input> | { [K in keyof Input]: ValidationField<Input[K]> | (() => Input[K]) }
  schema?: MaybeRef<Schema | undefined>
  scope?: string
  immediate?: boolean
  /** Optional diagnostic label. Registrations always receive a unique suffix. */
  name?: string
}

export type ValidationMeta = {
  path?: string
  isRequired: boolean
  message: string
  messages: string[]
  errors: ExtendedError[]
  isValidationVisible?: boolean
}

export type ValidationMetaOptions = {
  includeChildren?: boolean
  includeAncestors?: boolean
  /** Restrict errors to the nearest schema owner. Defaults to true. */
  local?: boolean
}

// Paths include parent sections and untyped leaves such as Zod coercions.
// Bound recursion like ObjectKey so self-referential models stay usable.
type PreviousDepth = [never, 0, 1, 2, 3, 4, 5]
type FieldKey<T> = keyof T & (string | number)
export type ValidationPath<T, Depth extends number = 6> = Depth extends 0
  ? never
  : unknown extends T
    ? string
    : T extends Date | Blob | Function
      ? never
      : T extends readonly (infer Item)[]
        ? `${number}` | `${number}.${ValidationPath<Item, PreviousDepth[Depth]>}`
        : T extends object
          ? { [K in FieldKey<T>]: `${K}` | `${K}.${ValidationPath<T[K], PreviousDepth[Depth]>}` }[FieldKey<T>]
          : never

function matchesPath(candidate: string, path: string, options: ValidationMetaOptions) {
  return candidate === path
    || (options.includeChildren && candidate.startsWith(`${path}.`))
    || (options.includeAncestors !== false && path.startsWith(`${candidate}.`))
}

type Store = ReturnType<typeof useValidationStore>

type Part = Store['validationParts']['value'][number]

function createReader<Path extends string>(store: Store, getScope: () => string, ownId?: string) {
  const nearest = injectLocal(store.ownerKey, undefined)

  function resolveField(scope: string, path: string | undefined, local: boolean) {
    if (local) {
      // A composable always reads its own registration. Path-based inputs
      // choose the closest active schema that actually declares the field.
      const own = ownId && nearest?.parts.value.find(part => part.componentName === ownId)
      if (ownId && !own) {
        return { inactive: true, isRequired: false }
      }
      if (own && own.schema) {
        return { owner: own, isRequired: !!path && (fieldRequired(own.schema, path) ?? true) }
      }

      let inactive = false
      let fallback: Part | undefined
      for (let group = nearest; group; group = group.parent) {
        const parts = group.parts.value
        for (let i = parts.length - 1; i >= 0; i--) {
          const owner = parts[i]!
          if (owner.scope !== scope) {
            continue
          }
          if (!owner.schema) {
            inactive = true
            continue
          }
          fallback ??= owner
          const isRequired = path ? fieldRequired(owner.schema, path) : false
          if (isRequired !== undefined) {
            return { owner, isRequired }
          }
        }
      }
      // Refinements may report errors at paths absent from the shape.
      if (fallback) {
        return { owner: fallback, isRequired: true }
      }
      // An inactive field can inherit an active ancestor, never a sibling.
      if (inactive) {
        return { inactive: true, isRequired: false }
      }
    }

    // A controller can sit above its fields. Derive markers independently
    // of errors so they remain stable while editing.
    if (path) {
      for (const part of store.validationParts.value) {
        if (part.scope === scope && part.schema) {
          const isRequired = fieldRequired(part.schema, path)
          if (isRequired !== undefined) {
            return { owner: undefined, isRequired }
          }
        }
      }
    }

    return { owner: undefined, isRequired: false }
  }

  function validate() {
    const scope = getScope()
    store.validate(scope)
    const errors = store.scopeErrors(scope)

    return { isValid: !errors.length, errors }
  }

  function reset() {
    store.reset(getScope())
  }

  function getMeta(path?: Path, options: ValidationMetaOptions = {}): ValidationMeta {
    const scope = getScope()
    const field = resolveField(scope, path, options.local !== false)
    if (field.inactive) {
      return { path, isRequired: false, isValidationVisible: false, errors: [], message: '', messages: [] }
    }
    const { owner, isRequired } = field
    let errors: ExtendedError[]
    if (owner && path && !options.includeChildren) {
      const byPath = owner.byPath
      errors = []
      if (options.includeAncestors !== false) {
        for (let dot = path.indexOf('.'); dot >= 0; dot = path.indexOf('.', dot + 1)) {
          errors.push(...byPath[path.slice(0, dot)] ?? [])
        }
      }
      errors.push(...byPath[path] ?? [])
    } else {
      const all = owner?.errors ?? store.scopeErrors(scope)
      errors = path ? all.filter(error => matchesPath(error.$path, path, options)) : [...all]
    }

    const messages = errors.map(error => error.$message)

    return {
      path,
      isRequired,
      message: messages.join(' • '),
      messages,
      errors,
      isValidationVisible: owner
        ? store.isValidationVisibleByComponentName.value[owner.componentName] ?? false
        : store.isValidationVisibleByScope.value[scope] ?? false,
    }
  }

  return {
    errorsStructure: store.errorsStructure,
    validate,
    reset,
    validation: {
      validate: () => {
        const { isValid, errors } = validate()

        return { isValid, errors: errors.map(error => error.$message) }
      },
      reset,
      getMeta,
    },
  }
}

export function useInputMetadata(getScope: () => string) {
  const store = injectValidationStore()

  return store && createReader<string>(store, getScope).validation.getMeta
}

export function useValidationReader(payload?: { scope?: string }) {
  return createReader<string>(useValidationStore(), () => payload?.scope ?? 'base')
}

export type ValidationErrorsStructure = {
  byScope: Record<string, ExtendedError[]>
  byScopeByPath: Record<string, Record<string, ExtendedError[]>>
  byScopeByComponentName: Record<string, Record<string, ExtendedError[]>>
}

export type SchemaValidation<Input> = {
  scope: string
  componentName: string
  errorsStructure: Readonly<Ref<ValidationErrorsStructure>>
  validate: () => { isValid: boolean, errors: ExtendedError[] }
  reset: () => void
  validation: {
    validate: () => { isValid: boolean, errors: string[] }
    reset: () => void
    getMeta: (path?: '' | ValidationPath<Input>, options?: ValidationMetaOptions) => ValidationMeta
  }
}

export function useSchemaValidation<Schema extends SchemaType, Input>(
  payload: ValidationOptions<Schema, Input> | undefined,
  engine: 'zod' | 'ark',
): SchemaValidation<Input> {
  const scope = payload?.scope ?? 'base'
  const componentName = `${payload?.name ?? engine}_${generateUUID()}`
  const store = useValidationStore()

  // A schema-less call is a scope controller, as used by QueryBuilder.
  const registered = payload && 'schema' in payload
  if (registered) {
    store.register({
      scope,
      componentName,
      ...('state' in payload && { state: payload.state }),
      // ArkType schemas are callable. Only unwrap refs here.
      get schema() {
        return toRaw(unref(payload.schema))
      },
    })
  }
  if (payload?.immediate) {
    store.validate(scope)
  }

  return {
    scope,
    componentName,
    ...createReader<'' | ValidationPath<Input>>(store, () => scope, registered ? componentName : undefined),
  }
}
