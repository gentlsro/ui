// Types
import type { HeadingLevel, IHeadingUi } from '../heading.theme'

export type IHeadingProps = {
  /**
   * The heading level (1 renders `<h1>`); 6 by default. Set the level that fits the page's heading order
   */
  level?: HeadingLevel

  /**
   * More inline padding for a heading on a filled background; a filled heading draws no highlight
   */
  filled?: boolean

  /**
   * A short accent line under the text (not drawn when `filled`)
   */
  highlighted?: boolean

  /**
   * Classes for the parts, merged over `headingTheme`: `base` (the root). One that conflicts with a default replaces
   * it. A part given here replaces that part's class from the app config (`heading.props.ui`)
   */
  ui?: IHeadingUi
}
