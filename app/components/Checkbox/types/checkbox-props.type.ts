// Types
import type { ControlColor, ControlSize } from '../../../theme/control'
import type { ICheckboxUi } from '../checkbox.theme'

export type ICheckboxProps = {
  /**
   * Value for the `check` state
   */
  checkValue?: any

  /**
   * Color of the checkbox: a preset (`primary`, `secondary`, `positive`, `warning`, `negative`, `info`, `light`,
   * `dark`, `darker`, `neutral`) or any CSS colour (`var(--brand)`)
   */
  color?: ControlColor

  /**
   * A function that can be provided to compare the `val` with `model`
   *
   * Usage: Complex structures that required `isEqual` or similar
   */
  comparatorFn?: (model: any, val: any) => boolean

  /**
   * Whether the checkbox is disabled (grayed out, not interactive)
   */
  disabled?: boolean

  /**
   * Allow the `indeterminate` state
   */
  indeterminate?: boolean

  /**
   * Value for the `indeterminate` state
   */
  indeterminateValue?: any

  /**
   * Label of the checkbox
   */
  label?: string | (() => string) | null

  /**
   * Class of the label, added to `ui.label`
   */
  labelClass?: string

  /**
   * Checkbox value
   */
  modelValue?: any

  /**
   * Name for the checkbox
   */
  name?: string

  /**
   * When true, the checkbox will not have the hover effect
   */
  noHoverEffect?: boolean

  /**
   * Whether the checkbox is readonly (shows value but not editable)
   */
  readonly?: boolean

  /**
   * Size of the checkbox
   */
  size?: ControlSize

  /**
   * Value for the `uncheck` state
   */
  uncheckValue?: any

  /**
   * Classes for the parts, merged over `checkboxTheme`: `base` (the root), `box`, `input`, `check`, `dash`, `label`.
   * One that conflicts with a default replaces it (`{ box: 'rounded-full' }` drops `rounded-sm`). A part given here
   * replaces that part's class from the app config (`checkbox.props.ui`)
   */
  ui?: ICheckboxUi

  /**
   * The props that should be passed to the input tag (<input>)
   */
  inputProps?: IItem
}
