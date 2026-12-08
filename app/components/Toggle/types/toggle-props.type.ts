// Theme
import type { IToggleUi } from '../toggle.theme'

export type ToggleState = 'checked' | 'unchecked' | 'indeterminate'

export type IToggleProps = {
  /**
   * Whether the toggle allows string values for the check/uncheck values
   * So the string "true" would still be considered as a checked value.
   * @default true
   */
  allowString?: boolean

  /**
   * The value of the toggle when it's checked.
   * @default true
   */
  checkValue?: any

  /**
   * Visuals: Whether the toggle "bullet" is contained within the toggle.
   * @default true
   */
  contained?: boolean

  /**
   * Whether the toggle is disabled.
   * @default false
   */
  disabled?: boolean

  /**
   * When true, the toggle will allow the `indeterminate` state
   */
  allowIndeterminate?: boolean

  /**
   * When true, the toggle will not have the hover effect
   */
  noHoverEffect?: boolean

  /**
   * The indeterminate value of the toggle.
   * @default null
   */
  indeterminateValue?: any

  /**
   * The toggle label
   */
  label?: string | ((payload: { state: ToggleState }) => string)

  /**
   * The actual value of the toggle.
   */
  modelValue?: any

  /**
   * Whether the toggle is readonly.
   */
  readonly?: boolean

  /**
   * The size of the toggle.
   */
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'auto'

  /**
   * The value of the toggle when it's unchecked.
   */
  uncheckValue?: any

  /**
   * Classes for the parts, merged over `toggleTheme`: `base` (the root), `track`, `bullet`, `icon`, `label` and
   * `hover` (the tint over the control on hover). One that conflicts with a default replaces it
   * (`{ track: 'rounded-md' }` drops `rounded-full`). A part given here replaces that part's class from the app
   * config (`toggle.props.ui`)
   */
  ui?: IToggleUi
}
