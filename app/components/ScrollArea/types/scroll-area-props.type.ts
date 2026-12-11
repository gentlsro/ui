import type { ScrollAreaController, ScrollAreaType } from '@ui-sdk/core/scroll-area'
import type { IScrollAreaUi } from '../scroll-area.theme'

export type IScrollAreaProps = {
  /**
   * Which axes get an overlay scrollbar. A scrollbar shows only while its axis overflows
   * @default 'both'
   */
  orientation?: 'vertical' | 'horizontal' | 'both'

  /**
   * When the scrollbars show: `hover` (while hovering or scrolling), `scroll` (while scrolling), `auto` (whenever
   * the content overflows) or `always`
   * @default 'hover'
   */
  type?: ScrollAreaType

  /**
   * How long the scrollbars stay after the pointer leaves or the scrolling stops, in ms
   * @default 600
   */
  scrollHideDelay?: number

  /**
   * Keeps the end in view while the content grows (a chat, a log): scrolling up lets go, scrolling back to the end
   * sticks again
   */
  stickToEnd?: boolean

  /**
   * Drives the scroll area from outside: create one with `createScrollAreaController()` from `@ui-sdk/core/scroll-area`
   */
  controller?: ScrollAreaController

  /**
   * Classes for the parts, merged over `scrollAreaTheme`: `base` (the root), `viewport` (the scrolling element),
   * `content`, `scrollbar`, `thumb` and `corner`
   */
  ui?: IScrollAreaUi
}
