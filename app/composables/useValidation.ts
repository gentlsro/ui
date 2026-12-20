import type { Type } from 'arktype'
import type { z } from 'zod'
import type { ValidationOptions } from '../stores/validation-reader'
import type { SchemaType } from '../validation/schema'
import { useSchemaValidation } from '../stores/validation-reader'

export type { ValidationMeta } from '../stores/validation-reader'

export type SchemaInput<Schema> = Schema extends z.ZodType
  ? z.input<Schema>
  : Schema extends Type
    ? Schema['inferIn']
    : unknown

/**
 * Validate reactive form inputs with a Zod 4 or ArkType schema before transforms or morphs run.
 * Pass `{ schema, state, scope? }` to register an owner, or omit `schema` (for example `{ scope }`)
 * to create a scope controller that reads and submits child owners. Passing `{ schema: undefined }`
 * registers an inactive owner until its schema ref becomes defined.
 * Read a field with `validation.getMeta(path)`. `validate()` returns structured errors for the scope,
 * `validation.validate()` returns messages, and `reset()` hides them without clearing state.
 */
export function useValidation<Schema extends SchemaType = SchemaType>(
  payload?: ValidationOptions<Schema, SchemaInput<Schema>>,
) {
  return useSchemaValidation<Schema, SchemaInput<Schema>>(payload)
}
