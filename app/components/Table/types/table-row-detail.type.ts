/** What the `row-detail` slot gets (row view: a panel under the row; card view: inside the card) */
export type ITableRowDetailContext<T = IItem, D = unknown> = {
  row: T
  key: string | number

  /** The row's index in the loaded rows */
  index: number
  mode: 'row' | 'card'

  /** `rowDetailConfig.load`'s result, cached per row key; the slot renders once it has landed */
  data: D

  /** Drops the cached `load` result and loads again */
  reload: () => void
  close: () => void

  /** The panel's element id (the toggle's `aria-controls`) */
  id: string
  customData: IItem
}

export type ITableRowDetailConfig<T = IItem, D = unknown> = {
  /**
   * Loads the panel's data on first open; cached per row key (dropped by `reload`, a refetch, and a new row object
   * for the key). Aborted when the row closes
   */
  load?: (row: T, ctx: { signal: AbortSignal }) => Promise<D> | D

  /** Rows that can open; the others show no toggle. Default: every row */
  expandable?: (row: T) => boolean

  /** More than one open row. Default true */
  multi?: boolean

  /** `'toggle'` (default): the chevron. `'row'`: also a row click (ignored with `rowClickable` or `to`) */
  trigger?: 'toggle' | 'row'

  /** `'column'` (default): the `_expandable` helper column. `'none'`: no toggle (open from the exposed methods) */
  toggle?: 'column' | 'none'

  /** `'viewport'` (default): as wide as the visible body, fixed while columns scroll. `'content'`: scrolls with them */
  width?: 'viewport' | 'content'

  /** Keep a closed panel mounted (its state, scroll and pending load). Default false */
  keepMounted?: boolean

  /** Before a row opens or closes. `false` (only `false`) refuses. Awaited */
  onToggle?: (payload: { row: T, key: string | number, open: boolean }) => void | boolean | Promise<void | boolean>
}
