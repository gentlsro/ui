import type { AllowedComponentProps } from 'vue'

// Types
import type { IInputLabelUi } from '../input-label.theme'
import type { ITooltipProps } from '../../Tooltip/types/tooltip-props.type'

export type IInputLabelProps = {
  /**
   * Whether the input has content or not
   */
  hasContent?: boolean

  /**
   * The input's id
   */
  id?: string

  /**
   * The input's label
   */
  label?: string | (() => string)

  /**
   * Label hint configuration
   */
  labelHint?: {
    label?: string
    icon?: string
    props?: Omit<
      Partial<ITooltipProps>,
      'modelValue' | 'referenceTarget'
    > & AllowedComponentProps
  }

  /**
   * The input's placeholder
   */
  placeholder?: string

  /**
   * The input's layout
   */
  layout?: 'inline' | 'label-inside' | 'regular'

  /**
   * Show a required marker. Omit to infer it from validation. This does not change the schema.
   */
  required?: boolean

  /**
   * The input's size
   *
   * `xs` is the 28 px row control of dense layouts (tables, cells); it is meant for inputs without a label
   */
  size?: 'xs' | 'sm' | 'md' | 'lg'

  /**
   * When true, the label will be `floating` even when with no content
   */
  stackLabel?: boolean

  /**
   * Clicking the label focuses the input
   *
   * Note: This is ONLY applicable for `inline` layout (the other layouts' label already passes the click through)
   */
  focusInputOnLabelClick?: boolean

  /**
   * The width of the label in the `inline` layout, on medium screens and up (CSS: `200px`, `12rem`)
   */
  labelInlineWidth?: string

  /**
   * Classes for the label's parts, merged over `inputLabelTheme`: `base` (the `<label>`), `content`, `text`, `hint`,
   * `hintIcon`. One that conflicts with a default replaces it
   */
  ui?: IInputLabelUi
}
