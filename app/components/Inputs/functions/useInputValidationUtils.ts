import { useInputMetadata } from '../../../stores/validation-reader'

// Types
import type { IInputWrapperProps } from '../../InputWrapper/types/input-wrapper-props.type'

export function useInputValidationUtils(props: IInputWrapperProps, options?: { includeChildren: boolean }) {
  const path = computed(() => {
    const source = props.validationPath

    return (typeof source === 'string' ? source : source?.path) || props.validation?.path || ''
  })

  const readMeta = useInputMetadata(() => {
    const source = props.validationPath

    return typeof source === 'object' ? source?.scope ?? 'base' : 'base'
  })
  const validationResult = computed(() => {
    return props.validation ?? (path.value ? readMeta?.(path.value, options) : undefined)
  })

  const isRequired = computed(() => {
    return validationResult.value?.isRequired
  })

  const issues = computed(() => {
    // Errors passed by the parent are always shown; validation messages once the validation is visible.
    // (the error container renders them as text)
    const errors = props.errors?.filter(Boolean) ?? []
    const msgs = validationResult.value?.isValidationVisible
      ? validationResult.value.messages ?? []
      : []

    return [...errors, ...msgs]
  })

  return {
    validationResult,
    isRequired,
    issues,
    path,
  }
}
