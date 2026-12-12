import type { z } from 'zod'
import type { ValidationMeta, ValidationOptions } from '../stores/validation-reader'
import { useSchemaValidation } from '../stores/validation-reader'

export type IZodNewResult = ValidationMeta

/**
 * Validate reactive form inputs before Zod transforms or defaults are applied.
 * Pass { schema, state, scope? }. Read a field with validation.getMeta(path).
 * validate() returns structured errors for the scope, validation.validate()
 * returns messages, and reset() hides them without clearing state.
 */
export function useZod<Validation extends z.ZodType = z.ZodType>(
  payload?: ValidationOptions<Validation, z.input<Validation>>,
) {
  return useSchemaValidation<Validation, z.input<Validation>>(payload, 'zod')
}
