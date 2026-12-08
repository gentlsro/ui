import type { VirtualizerOptions } from '@tanstack/vue-virtual'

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
   * @see https://tanstack.com/virtual/latest/docs/framework/vue/examples/sticky
   */
  stickyIndices?: number[]

  /**
   * The options to pass to the virtualizer
   *
   * @see https://tanstack.com/virtual/latest/docs/api/virtualizer
   */
  virtualizerOptions?: Partial<Pick<
    VirtualizerOptions<HTMLDivElement, HTMLDivElement>,
  'overscan' | 'scrollMargin' | 'getScrollElement'
  >>

  /** Classes for the parts (`base`, `content`, `row`), merged over the theme */
  ui?: IVirtualScrollerUi
}
