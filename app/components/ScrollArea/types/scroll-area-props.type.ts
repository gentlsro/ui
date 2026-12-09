import type PerfectScrollbar from 'perfect-scrollbar'
import type { IScrollAreaUi } from '../scroll-area.theme'

export type IScrollAreaProps = {
  /**
   * The `perfect-scrollbar` options
   */
  options?: PerfectScrollbar.Options

  /**
   * By default, the scroll area is initialized only after transitions in parent
   * elements have finished. Setting this to `true` will initialize the scroll area immediately.
   */
  immediate?: boolean

  /**
   * Classes for the parts, merged over `scrollAreaTheme`: `base` (the scrolling element)
   */
  ui?: IScrollAreaUi
}
