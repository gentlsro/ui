import type { InjectionKey } from 'vue'
import type { ComparatorEnum } from '$comparatorEnum'

const validationScope: InjectionKey<string> = Symbol('query builder validation')
const nonValueComparators = getNonValueComparators()

// Dialogs and inline editors submit independently. A standalone QueryBuilder
// still supports a host controller listening on the original scope.
export function provideQueryValidation() {
  const scope = `_qb_${useId()}`
  provide(validationScope, scope)

  return useValidationResult({ scope }).validation
}

export function useQueryValidationScope() {
  return inject(validationScope, '_qb')
}

export function isFilterValueValid(comparator: ComparatorEnum, value: unknown) {
  return nonValueComparators.includes(comparator)
    ? isNil(value)
    : !isNil(value) && value !== '' && (!Array.isArray(value) || value.length > 0)
}
