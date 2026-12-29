import type { TableColumn } from '../../Table/models/table-column.model'

import type { IVirtualScrollerUi } from '../virtual-scroller.theme'

/** What horizontal virtualization needs from a column: its width (`_width` in px, or `width` like `120px`) */
export type IVirtualScrollerColumn = {
  width: string
  _width?: number
}

export type IVirtualScrollerProps<T, C extends IVirtualScrollerColumn = TableColumn<T>> = {
  /** Bind the viewport and content of an enclosing ScrollArea to the virtualizer's own elements. */
  bindScrollArea?: (part: 'viewport' | 'content', ref: (el: HTMLDivElement | null) => void) => Record<string, unknown>

  /** Columns available to the row slot and optional horizontal virtualization. */
  columns?: C[]

  /** Virtualize columns as well as rows. Defaults to false. */
  virtualizeColumns?: boolean

  /**
   * The column property that identifies a virtualized column
   *
   * @default 'field'
   */
  columnKey?: string

  /**
   * Row indices that stick to the top while scrolling (typically group headers). The last one at or above the
   * first visible row stays pinned.
   */
  stickyIndices?: number[]

  /**
   * The level (1 = outermost) of a sticky row, for nested headers: the parents of the pinned row stay pinned above
   * it, one per level. Without it one row is pinned at a time.
   */
  stickyLevel?: (index: number) => number

  /**
   * The number of rows to render during SSR, using TanStack initialRect.
   * The actual viewport is observed after mount.
   */
  initialRowsRenderCount?: number

  /**
   * When adding more rows to the virtual scroller, this must be set to true
   * to not override calculated heights
   *
   * Note: This is only relevant for dynamic row heights
   */
  fetchMore?: boolean

  /**
   * When true, the component will NOT emit scroll events (performance)
   */
  noScrollEmit?: boolean

  /**
   * The overscan (in pixels) for both top and bottom directions
   */
  overscan?: { top?: number, bottom?: number }

  /**
   * The data rows
   */
  rows?: T[]

  /**
   * The height of each row
   */
  rowHeight?: number

  /**
   * The key to use for each row
   */
  rowKey?: keyof T

  /**
   * The threshold for amount of items for virtual scroller to kick in, otherwise it will be
   * a regular div with scroll
   */
  threshold?: number

  /**
   * Watch for width changes
   */
  watchWidth?: boolean

  /**
   * Classes for the parts (`base`, `content`, `row`), merged over the theme: a class that conflicts with a default
   * replaces it. A style for the viewport goes on the component itself (`style` falls through to it)
   */
  ui?: IVirtualScrollerUi
}
