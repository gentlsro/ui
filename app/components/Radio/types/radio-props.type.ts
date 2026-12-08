// Types
import type { ControlColor, ControlSize } from '../../../theme/control'

// Theme
import type { IRadioUi } from '../radio.theme'

export type IRadioProps = {
  /**
   * The colour of the ring and dot: a preset (`primary`, `positive`, …) or any CSS colour (`var(--brand)`, `#e11d48`)
   */
  color?: ControlColor

  /**
   * A function that can be provided to compare the `val` with `model`
   */
  comparatorFn?: (model: any, val: any) => boolean

  /**
   * Whether the radio is disabled
   */
  disabled?: boolean

  /**
   * The label of the radio
   */
  label?: string

  /**
   * Model value: the radio is checked when it matches `val`. Inside a RadioGroup the group's value is used instead
   */
  modelValue?: any

  /**
   * The name of the hidden input; radios of the same name are one group for the arrow keys. Inside a RadioGroup the
   * group's name is used when this is not given
   */
  name?: string

  /**
   * When true, the radio will not have an hover effect
   */
  noHoverEffect?: boolean

  /**
   * The size of the radio
   */
  size?: ControlSize

  /**
   * The value of the radio
   */
  val: any

  /**
   * Classes for the parts, merged over `radioTheme`: `base` (the root), `input`, `control` (the svg), `ring`, `dot`,
   * `label` and `hover` (the tint over the control on hover). One that conflicts with a default replaces it. A part
   * given here replaces that part's class from the app config (`radio.props.ui`)
   */
  ui?: IRadioUi
}
