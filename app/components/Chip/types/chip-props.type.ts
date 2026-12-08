import type { AllowedComponentProps } from 'vue'

// Types
import type { IBtnProps, INavigation } from '../../Button/types/btn-props.type'
import type { ITooltipProps } from '../../Tooltip/types/tooltip-props.type'
import type { IChipUi } from '../chip.theme'

export type IChipProps = INavigation & {
  /**
   * Whether the chip has the CopyBtn
   */
  hasCopy?: boolean

  /**
   * Whether the chip has the button to remove it
   */
  hasRemove?: boolean

  /**
   * The chip's icon
   */
  icon?: ClassType

  /**
   * The chip's label
   */
  label?: string | number | (() => string | number)

  /**
   * Partial props for the remove button
   */
  removeBtn?: Partial<IBtnProps> & AllowedComponentProps

  /**
   * Whether the chip has the ripple effect
   */
  ripple?: boolean

  /**
   * Whether the chip centered
   */
  center?: boolean

  /**
   * Tooltip configuration
   */
  tooltip?: {
    label?: string
    props?: Partial<ITooltipProps> & AllowedComponentProps
  }

  /**
   * Classes for the parts, merged over `chipTheme`: `base` (the root), `icon`, `label`. One that conflicts with a
   * default replaces it. A part given here replaces that part's class from the app config (`chip.props.ui`)
   */
  ui?: IChipUi
}
