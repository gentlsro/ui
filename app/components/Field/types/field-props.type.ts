import type { CSSProperties } from 'vue'

// Types
import type { IInputProps } from '../../Inputs/types/input-props.type'
import type { IInputWrapperUi } from '../../InputWrapper/input-wrapper.theme'

export type IFieldProps = Omit<IInputProps, 'ui'> & {
  /**
   * Classes for the parts, merged over `inputWrapperTheme` (see InputWrapper's `ui`)
   */
  ui?: IInputWrapperUi & {
    /**
     * The append row in the old callback shape, read by Selector only until it moves to the theme's `addon`
     *
     * @deprecated Use `addon`
     */
    appendClass?: (payload: { defaults: { base: string, all: string } }) => ClassType

    /** @deprecated Use `addon` */
    appendStyle?: () => CSSProperties
  }

  /**
   * Attributes for the control (the focusable element), such as the roles and states of a component built on Field:
   * Selector's `role="combobox"`, `aria-expanded`, …
   */
  controlAttrs?: Record<string, unknown>

  /**
   * The value
   */
  modelValue?: any

  /**
   * Flag to notify the component there is no content
   *
   * Takes precedence over `hasContent`
   */
  noContent?: boolean

  /**
   * Handling events
   */
  eventHandlers?: {
    /**
     * Function to call when the focus event is triggered
     * The additional `args` are dependent on the type of input
     *
     * (You probably don't want to use this)
     */
    onFocus?: (ev?: PointerEvent | FocusEvent, ...args: any[]) => void | undefined

    /**
     * Function to call before the focus event is triggered
     * The additional `args` are dependent on the type of input
     * You can return an object to customize the behavior
     */
    onBeforeFocus?: (
      ev?: PointerEvent | FocusEvent,
      ...args: any[]
    ) => { shouldFocus?: boolean, shouldHideFloating?: boolean } | undefined
  }
}
