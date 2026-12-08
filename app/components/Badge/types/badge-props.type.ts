// Types
import type { BadgeColor, IBadgeUi } from '../badge.theme'

export type IBadgeProps = {
  /**
   * Fill colour preset; without one the badge takes its parent's colours
   */
  color?: BadgeColor

  /**
   * The counter of the badge
   */
  counter?: number | string

  /**
   * Places the badge in the normal flow instead of on its parent's top-right corner
   */
  inline?: boolean

  /**
   * Classes for the parts, merged over `badgeTheme`: `base` (the root). One that conflicts with a default replaces
   * it. A part given here replaces that part's class from the app config (`badge.props.ui`)
   */
  ui?: IBadgeUi
}
