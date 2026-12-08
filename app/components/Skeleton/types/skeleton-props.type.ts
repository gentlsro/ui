// Types
import type { ISkeletonUi, SkeletonVariant } from '../skeleton.theme'

export type ISkeletonProps = {
  /**
   * The length of one animation cycle, in milliseconds
   */
  animationSpeed?: number

  /**
   * Variant of the skeleton
   */
  variant?: SkeletonVariant

  /**
   * Classes for the parts, merged over `skeletonTheme`: `base` (the root). One that conflicts with a default replaces
   * it. A part given here replaces that part's class from the app config (`skeleton.props.ui`)
   */
  ui?: ISkeletonUi
}
