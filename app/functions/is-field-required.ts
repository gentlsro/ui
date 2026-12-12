import type { SchemaType } from '../validation/schema'
import { fieldRequired } from '../validation/schema'

export type { SchemaType } from '../validation/schema'
export { isArkTypeSchema, isZodSchema } from '../validation/schema'

/** Infer a required marker from a schema without running user validation code. */
export function isFieldRequired(payload: { path: string, schema: SchemaType }): boolean {
  return fieldRequired(payload.schema, payload.path) ?? true
}
