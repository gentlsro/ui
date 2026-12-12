import type { Type } from 'arktype'
import type { ValidationMeta, ValidationOptions } from '../stores/validation-reader'
import { useSchemaValidation } from '../stores/validation-reader'

export type IArkResult = ValidationMeta

/**
 * Validate reactive form inputs before ArkType morphs are applied.
 * Pass { schema, state, scope? }. Read a field with validation.getMeta(path).
 * validate() returns structured errors for the scope, validation.validate()
 * returns messages, and reset() hides them without clearing state.
 */
export function useArk<Validation extends Type = Type>(
  payload?: ValidationOptions<Validation, Validation['inferIn']>,
) {
  return useSchemaValidation<Validation, Validation['inferIn']>(payload, 'ark')
}
