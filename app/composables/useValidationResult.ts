import { useValidationReader } from '../stores/validation-reader'

/** Read the nearest field owner and submit or reset the whole named scope. */
export function useValidationResult(payload?: { scope?: string }) {
  return useValidationReader(payload)
}
