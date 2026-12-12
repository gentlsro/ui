// Types
import type { IInputWrapperProps } from '../../InputWrapper/types/input-wrapper-props.type'

// Padding and decorative content focus the field. An action inside a slot
// owns its focus, even when the click lands on a nested icon.
export function isInputFocusTarget(target?: Element | null) {
  const part = target?.closest(
    '[data-focusable], button, a[href], input, textarea, select, summary, [role="button"], [tabindex], [contenteditable="true"]',
  )

  return !!part?.matches('[data-focusable], [data-slot="control"], [data-slot="clear"]')
}

export function useInputWrapperUtils() {
  function getInputWrapperProps(props: IInputWrapperProps) {
    return reactivePick(
      props,
      'disabled',
      'errorTakesSpace',
      'errors',
      'errorVisible',
      'hasContent',
      'hint',
      'label',
      'labelHint',
      'layout',
      'loading',
      'marker',
      'modelValue',
      'noBorder',
      'originalValue',
      'placeholder',
      'readonly',
      'required',
      'size',
      'stackLabel',
      'focusInputOnLabelClick',
      'labelInlineWidth',
      'validation',
      'validationPath',
      'preferMargin',
      'variant',
    )
  }

  return {
    getInputWrapperProps,
  }
}
