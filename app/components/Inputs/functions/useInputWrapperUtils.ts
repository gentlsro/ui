// Types
import type { IInputWrapperProps } from '../../InputWrapper/types/input-wrapper-props.type'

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
