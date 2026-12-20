import type { InjectionKey, ShallowRef } from 'vue'
import { computed, inject, isRef, onScopeDispose, reactive, ref, shallowRef, toRef, unref } from 'vue'
import { createInjectionState, injectLocal, provideLocal } from '@vueuse/core'
import type { ArkError } from 'arktype'
import { translateZodIssue } from '#layers/utilities/app/functions/translate-zod-issue'
import { $t } from '#layers/utilities/app/utils/$t'
import { translateArkError } from '#layers/utilities/shared/utils/translate-ark-error'
import { generateUUID } from '#layers/utilities/shared/utils/generate-uuid'
import { isPlainObject } from '#layers/utilities/shared/utils/object-path'
import type { ExtendedError } from './validation-reader'
import type { SchemaType } from '../functions/is-field-required'
import { isArkTypeSchema, isStateGetter, isZodSchema } from '../validation/schema'
import { flattenArkErrors, isArkErrors } from '../functions/validation-results'

export type { ExtendedError } from './validation-reader'

type Registration = {
  scope: string
  componentName: string
  readonly schema?: SchemaType
  state?: unknown
}

type ErrorIndex = Record<string, ExtendedError[]>
type OwnerGroup = {
  parts: ShallowRef<ValidationPart[]>
  parent?: OwnerGroup
}
type ValidationPart = Registration & {
  readonly errors: ExtendedError[]
  readonly byPath: ErrorIndex
}

type IPayload = {
  injectionKey?: string
}

export const VALIDATION_INJECTION_KEY: InjectionKey<string> = Symbol('__validation')

// Scope and path names are arbitrary user data, including "constructor" and "toString".
function dictionary<T>(): Record<string, T> {
  return Object.create(null)
}

// ArkType clones property descriptors before applying morphs. Resolve each
// property on first read so transforms see plain values, unused getters stay
// idle and writes affect only this parse's copy. Also handles frozen records.
function snapshot(value: unknown, seen = new Map<object, object>()): unknown {
  const input = unref(value)
  if (!isPlainObject(input) && !Array.isArray(input)) {
    return input
  }
  if (seen.has(input)) {
    return seen.get(input)
  }

  const result = Array.isArray(input) ? [] : Object.create(Object.getPrototypeOf(input))
  if (Array.isArray(input)) {
    result.length = input.length
  }
  seen.set(input, result)
  for (const key of Object.keys(input)) {
    let resolved = false
    let field: unknown
    Object.defineProperty(result, key, {
      enumerable: true,
      configurable: true,
      get() {
        if (!resolved) {
          field = snapshot(Reflect.get(input, key), seen)
          resolved = true
        }

        return field
      },
      set(value) {
        field = value
        resolved = true
      },
    })
  }

  return result
}

function resolveState(state: unknown, schema: SchemaType) {
  if (typeof state === 'function') {
    return !state.length && isStateGetter(schema) ? state() : state
  }
  if (isRef(state) || (!isPlainObject(state) && !Array.isArray(state))) {
    return unref(state)
  }

  // Vue unwraps nested record refs lazily. Read only the fields requested
  // by the parser, including when several schemas share the same model.
  // A proxy cannot substitute a different value for a frozen property.
  const model = Object.isFrozen(state) ? snapshot(state) as object : reactive(state)
  let getters: Map<string, unknown> | undefined

  return new Proxy(model, {
    get(target, key, receiver) {
      const field = Reflect.get(target, key, receiver)
      if (typeof field === 'function' && typeof key === 'string' && !field.length
        && Object.hasOwn(target, key) && isStateGetter(schema, key)) {
        getters ??= new Map()
        if (!getters.has(key)) {
          getters.set(key, field())
        }

        return getters.get(key)
      }

      // Array indices and shallow reactive records can still hold refs.
      return unref(field)
    },
  })
}

function parse(part: Registration): ExtendedError[] {
  const { schema, componentName } = part
  if (!schema || !Object.hasOwn(part, 'state')) {
    return []
  }

  const state = resolveState(part.state, schema)
  if (isZodSchema(schema)) {
    const result = schema.safeParse(state, { error: translateZodIssue })

    return result.success
      ? []
      : result.error.issues.map(issue => ({
          $path: issue.path.join('.'),
          $message: issue.message,
          $schema: schema,
          $componentName: componentName,
          error: issue,
        }))
  }

  if (isArkTypeSchema(schema)) {
    const result = schema(schema.in === schema ? state : snapshot(state))

    return isArkErrors(result)
      ? flattenArkErrors(result).map(error => ({
          $path: error.path.join('.'),
          $message: translateArkError(error as ArkError, $t),
          $schema: schema,
          $componentName: componentName,
          error,
        }))
      : []
  }

  throw new TypeError('useValidation supports Zod 4 and ArkType schemas.')
}

function indexPaths(errors: ExtendedError[]) {
  const paths = dictionary<ExtendedError[]>()
  for (const error of errors) {
    const group = paths[error.$path] ??= []
    group.push(error)
  }

  return paths
}

// A throwing computed can retain its previous success. Cache the outcome,
// then rethrow on every read until a reactive dependency changes.
function cachedValidation<T>(read: () => T) {
  const outcome = computed(() => {
    try {
      return { value: read() }
    } catch (error) {
      return { error }
    }
  })

  return toRef(() => {
    const result = outcome.value
    if ('error' in result) {
      throw result.error
    }

    return result.value
  })
}

function createStore() {
  // Keep the source refs intact. Deep reactivity would unwrap falsy values
  // and proxy schema internals. Each owner tracks only its own dependencies.
  const validationParts = shallowRef<ValidationPart[]>([])
  const isValidationVisibleByScope = ref(dictionary<boolean>())
  const isValidationVisibleByComponentName = ref(dictionary<boolean>())
  const ownerKey: InjectionKey<OwnerGroup> = Symbol('validation owners')

  // One stable provide per component. Disposing an effect removes its entry
  // without retaining a chain of closures over previous registrations.
  function localOwners() {
    const parent = inject(ownerKey, undefined)
    const local = injectLocal(ownerKey, undefined)
    if (local && local !== parent) {
      return local
    }

    const group = { parent, parts: shallowRef<ValidationPart[]>([]) }
    provideLocal(ownerKey, group)

    return group
  }

  function setVisible(scope: string, visible: boolean) {
    isValidationVisibleByScope.value[scope] = visible
    for (const part of validationParts.value) {
      if (part.scope === scope) {
        isValidationVisibleByComponentName.value[part.componentName] = visible
      }
    }
  }

  function register(source: Registration) {
    const errors = cachedValidation(() => parse(source))
    const byPath = cachedValidation(() => indexPaths(errors.value))
    const { componentName, scope } = source
    const part: ValidationPart = {
      componentName,
      scope,
      get state() {
        return source.state
      },
      get schema() {
        return source.schema
      },
      get errors() {
        return errors.value
      },
      get byPath() {
        return byPath.value
      },
    }
    validationParts.value = [...validationParts.value, part]

    const group = localOwners()
    group.parts.value = [...group.parts.value, part]

    onScopeDispose(() => {
      group.parts.value = group.parts.value.filter(item => item !== part)
      validationParts.value = validationParts.value.filter(item => item !== part)
      delete isValidationVisibleByComponentName.value[componentName]
      if (!validationParts.value.some(item => item.scope === scope)) {
        delete isValidationVisibleByScope.value[scope]
      }
    })
  }

  function scopeErrors(scope: string) {
    return validationParts.value.filter(part => part.scope === scope).flatMap(part => part.errors)
  }

  // The aggregate inspection API is lazy. Looking up one field or submitting
  // one scope never forces other forms to run.
  const errorsStructure = cachedValidation(() => {
    const byScope = dictionary<ExtendedError[]>()
    const byScopeByComponentName = dictionary<ErrorIndex>()
    const byScopeByPath = dictionary<ErrorIndex>()
    for (const { scope, componentName, errors } of validationParts.value) {
      const all = byScope[scope] ??= []
      const owners = byScopeByComponentName[scope] ??= dictionary()
      const paths = byScopeByPath[scope] ??= dictionary()
      if (errors.length) {
        owners[componentName] = [...errors]
      }
      for (const error of errors) {
        all.push(error)
        const group = paths[error.$path] ??= []
        group.push(error)
      }
    }

    return { byScope, byScopeByPath, byScopeByComponentName }
  })

  return {
    validationParts,
    isValidationVisibleByScope,
    isValidationVisibleByComponentName,
    errorsStructure,
    errorsByScope: cachedValidation(() => errorsStructure.value.byScope),
    register,
    ownerKey,
    scopeErrors,
    validate: (scope: string) => setVisible(scope, true),
    reset: (scope: string) => setVisible(scope, false),
  }
}

// Standalone inputs only read an existing provider. They do not need a store.
export function injectValidationStore() {
  const key = injectLocal(VALIDATION_INJECTION_KEY, undefined)

  return key ? injectLocal<ReturnType<typeof createStore> | undefined>(key, undefined) : undefined
}

export function useValidationStore(payload?: IPayload) {
  let injectionKey = payload?.injectionKey ?? injectLocal(VALIDATION_INJECTION_KEY, undefined)

  if (!injectionKey) {
    injectionKey = generateUUID()
    provideLocal(VALIDATION_INJECTION_KEY, injectionKey)
  }

  const [provideStore, consumeStore] = createInjectionState(createStore, { injectionKey })

  return consumeStore() ?? provideStore()
}
