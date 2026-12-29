import type { IVirtualScrollerUi } from '../virtual-scroller.theme'

export type IVirtualScrollerVerticalProps<T extends IItem = IItem> = {
  /**
   * The data rows
   */
  rows: T[]

  /** Keep measured heights when an existing page is appended. */
  fetchMore?: boolean

  /** Disable automatic and explicitly triggered virtualScroll notifications. */
  noScrollEmit?: boolean

  /** Bounded first-pass row count for matching server HTML and hydration. */
  initialRowsRenderCount?: number

  /**
   * The height of each row
   *
   * NOTE: This acts as the minimum height - if the row content is taller,
   * the row will be adjusted automatically.
   */
  rowHeight?: number

  /**
   * The key to use for each row
   */
  rowKey?: keyof T

  /**
   * Row indices that stick to the top while scrolling.
   *
   * Typically group headers. The active sticky row updates as you scroll.
   *
   */
  stickyIndices?: number[]

  /**
   * The level (1 = outermost) of a sticky row, for nested headers: the parents of the pinned row stay pinned above
   * it, one per level. Without it one row is pinned at a time.
   */
  stickyLevel?: (index: number) => number

  /**
   * Virtualizer options: `overscan` (rows rendered past each edge, 5 by default), `scrollMargin` (px above the rows
   * inside the scroller) and `getScrollElement` (another element that scrolls the rows)
   */
  virtualizerOptions?: {
    overscan?: number
    scrollMargin?: number
    getScrollElement?: () => HTMLElement | null | undefined
  }

  /** Classes for the parts (`base`, `content`, `row`), merged over the theme */
  ui?: IVirtualScrollerUi
}
