import type { AllowedComponentProps } from 'vue'

// Types
import type { IBtnProps } from '../../Button/types/btn-props.type'
import type { ButtonGroupVariant, IButtonGroupUi } from '../button-group.theme'

export type IButtonGroupProps = {
  /**
   * How the group looks
   * - `pill`: the buttons in a rounded outline, the active one filled with the primary color
   * - `segmented`: the buttons in one recessed track, the active one raised; compact, for dense panels. It is a radio
   *   group: one tab stop, the arrow keys move the choice
   */
  variant?: ButtonGroupVariant

  /**
   * Whether the buttons are disabled
   */
  disabled?: boolean

  /**
   * The value of the active button
   */
  modelValue?: string | number

  /**
   * A list of buttons in the group
   */
  buttons: Array<IBtnProps & AllowedComponentProps & { 'value': any, 'data-testid'?: string }>

  /**
   * Classes for the parts, merged over `buttonGroupTheme`: `base` (the root), `button` (every option), `active` (the
   * active option, over `button`). One that conflicts with a default replaces it. A part given here replaces that
   * part's class from the app config (`buttonGroup.props.ui`)
   */
  ui?: IButtonGroupUi
}
