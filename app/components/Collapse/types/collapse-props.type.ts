// Theme
import type { ICollapseUi } from '../collapse.theme'

export type ICollapseProps = {
  /**
   * When true, the content's height will be watched and every change will trigger
   * a transition
   */
  autoAdjustHeight?: boolean

  /**
   * The height of the content
   *
   * NOTE: By default, the height is based on the actual content
   */
  contentHeight?: number

  /**
   * When true, the content will have a `position: absolute`
   */
  floating?: boolean

  /**
   * The header icon
   */
  icon?: ClassType

  /**
   * Whether the `Collapse` is loading
   */
  loading?: boolean

  /**
   * The maximum height for the content
   */
  maxContentHeight?: number

  /**
   * State of the `Collapse` open/closed
   */
  modelValue?: boolean

  /**
   * When true, the expand icon will not be shown
   */
  noExpandIcon?: boolean

  /**
   * When true, the `Collapse` will not try to calculate the height of the content,
   * it will "just render it". This will also turn off transitions.
   */
  noHeightCalculation?: boolean

  /**
   * When true, the `Collapse` will not use the expand/collapse transition
   */
  noTransition?: boolean

  /**
   * The subtitle of the `Collapse`
   */
  subtitle?: string | (() => string)

  /**
   * The title of the `Collapse`
   */
  title?: string | (() => string)

  /**
   * Classes for the parts, merged over `collapseTheme`: `base` (the root), `header`, `icon`, `text`, `title`,
   * `subtitle`, `right` (loader and expand icon), `expandIcon`, `content` (the panel) and `contentInner` (the padded
   * box around the slot). One that conflicts with a default replaces it (`{ contentInner: 'p-0' }` drops `p-2`). A
   * part given here replaces that part's class from the app config (`collapse.props.ui`)
   */
  ui?: ICollapseUi

  /**
   * Functions that gets called before the collapse is shown
   *
   * Usage: Fetching data to show in the collapse
   * If the function returns a `false` the collapse will not be shown at all
   */
  beforeShowFnc?: () => Promise<void | false> | void | false
}
