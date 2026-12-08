// Types
import type { ISeparatorUi } from '../separator.theme'

export type ISeparatorProps = {
  /**
   * Only visual: hidden from assistive technology (`role="none"`), for a line the content around it already explains
   */
  decorative?: boolean

  /**
   * When true, some space will be added on both sides of the separator
   */
  spaced?: boolean

  /**
   * To indicate if the separator is vertical
   */
  vertical?: boolean

  /**
   * The separator will have some free space on its main axis
   */
  inset?: boolean

  /**
   * Classes for the parts, merged over `separatorTheme`: `base` (the root). One that conflicts with a default
   * replaces it. A part given here replaces that part's class from the app config (`separator.props.ui`)
   */
  ui?: ISeparatorUi
}
