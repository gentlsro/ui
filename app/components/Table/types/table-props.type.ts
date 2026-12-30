// Types
import type { AnchorHTMLAttributes, CSSProperties } from 'vue'
import type { IUILinkProps } from '../../Link/types/link-props.type'
import type { Required } from 'utility-types'
import type { NavigationTarget } from '../../../types/navigation-target.type'
import type { ITableTotal } from './table-total.type'
import type { ITableLayout } from './table-layout.type'
import type { ITableRowEdit } from './table-row-edit.type'
import type { TableFeature } from './table-feature.type'
import type { ISelection } from '../../../types/selection.type'
import type { ITableFetchPayload } from './table-fetch-payload.type'
import type { IDialogProps } from '../../Dialog/types/dialog-props.type'
import type { IDrawerProps } from '../../Drawer/types/drawer-props.type'
import type { IQueryBuilderProps } from '../../QueryBuilder/types/query-builder-props.type'
import type { IVirtualScrollEvent } from '../../VirtualScroller/types/virtual-scroll-event.type'
import type { IVirtualScrollerProps } from '../../VirtualScroller/types/virtual-scroller-props.type'
import type { IQueryBuilderRow } from '../../QueryBuilder/types/query-builder-row-props.type'
import type { ITableFilterItem } from './table-filter-item.type'
import type { ITableExport } from './table-export.type'
import type { ITableRowDetailConfig } from './table-row-detail.type'
import type { ITableGroupConfig } from './table-group.type'

// Models
import type { TableColumn } from '../models/table-column.model'

// Functions
import type { tableNavigate } from '../functions/table-navigate'
import type { tableExtractSortingFromUrl } from '../functions/table-extract-sorting-from-url'
import type { tableExtractFiltersFromUrl } from '../functions/table-extract-filters-from-url'
import type { tableExtractSelectedColumnsFromUrl } from '../functions/table-extract-selected-columns-from-url'
import type { tableSerializeSorting } from '../functions/table-serialize-sorting'
import type { tableSerializeFilters } from '../functions/table-serialize-filters'
import type { tableSerializeSelect } from '../functions/table-serialize-select'
import type { tableBuildFetchPayload } from '../functions/table-build-fetch-payload'
import type { tableBuildQueryParams } from '../functions/table-build-query-params'
import type { tableSaveLayout } from '../functions/table-save-layout'
import type { tableDeleteLayout } from '../functions/table-delete-layout'
import type { getStateColumnData } from '../functions/get-state-column-data'
import type { tableFilterValueChangeDebounce } from '../functions/table-filter-value-change-debounce'
import type { tableExtractPaginationFromUrl } from '../functions/table-extract-pagination-from-url'
import type { tableSerializePagination } from '../functions/table-serialize-pagination'
import type { tableGetLayoutMeta } from '../functions/table-get-layout-meta'

// Theme
import type { ITableUi } from '../table.theme'

// Store
import type { useTableStore } from '../stores/table.store'

/**
 * The row in callbacks that took `any` before the Table was generic: `any` while the row type is unknown (no typed
 * `rows`, no `@vue-generic`), so untyped tables keep accepting callbacks that declare their own row type
 */
export type ITableLooseRow<T> = IItem extends T ? any : T

export type ITableProps<
  T extends IItem = IItem,
  K extends typeof tableBuildFetchPayload = typeof tableBuildFetchPayload,
> = {
  /**
   * Whether multiple filters of the same comparator can be used within field filter
   */
  allowComparatorsOfSameType?: boolean

  /**
   * When true, the table content (header + content) will have a border
   */
  bordered?: boolean

  /**
   * The breakpoint at which the table should switch to mobile view
   */
  breakpoint?: number

  /**
   * @deprecated The column selection opens in a right-side `Drawer`: use
   * `columnSelectionDrawerProps`. Only `title`, `persistent` (no closing on an
   * outside press), `noTransition`, `ignoreClickOutside` and `beforeHideFnc`
   * still apply; the other `Dialog` props are ignored.
   */
  columnSelectionDialogProps?: Partial<IDialogProps>

  /**
   * The props passed to the column selection `Drawer` (`width`, `side`,
   * `closeOnClickOutside`, `resizableConfig`, `ui`, …); the drawer opens on the
   * right, full height and resizable by default
   */
  columnSelectionDrawerProps?: Partial<Omit<IDrawerProps, 'modelValue'>>

  /**
   * Definition of the table columns
   */
  columns?: TableColumn<any>[]

  /**
   * Ordered column fields to filter next to search. Changing this list keeps
   * existing filters. Supply getDistinctData on a column for a checkbox list.
   * Enable the quickFilters feature for pinning. Order and empty selections
   * follow storageKey, noState and autoSaveSchema. Named layouts can save
   * the pins independently of the active conditions.
   */
  quickFilters?: readonly string[]

  /**
   * Enable editing in both views, or use `view` to limit it to one.
   *
   * Cards edit all editable fields with shared Save/Cancel actions by default.
   * Desktop rows edit one cell at a time. Set `mode` to override either default:
   * `cell` edits one field; `row` edits all editable fields together.
   */
  editable?: boolean | { view?: 'card' | 'row', mode?: 'cell' | 'row' }

  /** Optional async transaction for full-row editing. Cell-mode hooks remain column-specific. */
  rowEdit?: ITableRowEdit

  /**
   * Pin table elements. The separate `freeze` feature enables column freeze controls.
   */
  freeze?: {
    /**
     * Pin desktop row actions to the right during horizontal scrolling. Default: false.
     * The default actions use 3.75rem and custom actions use 5.25rem.
     * Set `--table-row-actions-width` to change the width.
     */
    rowActions?: boolean
  }

  /**
   * A value that is used for comparators like `ComparatorEnum.IS_EMPTY`
   */
  emptyValue?: any

  /**
   * A list of export definitions
   */
  exportData?: ITableExport[]

  /**
   * A list of features that should be enabled within the table
   */
  features?: TableFeature[]

  /**
   * A function that may return a component that is used in specific cases for the
   * column filter value.
   *
   * Priority of the shown filter component is:
   * `TableColumn.filterComponent` > `getFilterComponent` > default input based on `dataType`
   *
   * NOTE: This will also be passed down to the query builder
   */
  getFilterComponent?: (
    column: TableColumn<any>,
    filterItem: ITableFilterItem,
  ) => Required<Partial<NonNullable<TableColumn['filterComponent']>>, 'component'> | undefined

  /**
   * Whether the row should be clickable
   */
  rowClickable?: boolean

  /**
   * The default key for the table rows
   * @default 'id'
   */
  rowKey?: string

  /**
   * The data (rows) of the table. Their type is the row type of the slots and row callbacks
   */
  rows?: T[]

  /**
   * Autofit configuration
   */
  autoFit?: {
    /**
     * Whether to autofit the columns on initialization
     *
     * NOTE: By default, the table will get auto-fit based on the `uiState.table.autoFit` value,
     * but if you set this to `forced`, the table will force the `mode` set in this prop.
     */
    onInit?: boolean | 'forced'

    /**
     * The mode to use for the autofit
     *
     * `fill`: each column as wide as its content and header need, free text columns take the rest and give way first
     * when the columns do not fit (then the table scrolls); columns given a width keep it
     */
    mode?: 'justify' | 'stretch' | 'fit' | 'fit-with-header' | 'fill' | null

    /**
     * The number of rows to consider when calculating the autofit
     */
    rowsLimit?: number

    /**
     * The maximum width of the column in characters
     */
    maxColumnWidthChars?: number
  }

  /**
   * Initial schema for the table, if this is used, it takes priority over everything,
   * even the URL
   */
  initialSchemaConfig?: {
    /**
     * The schema to use
     */
    schema?: string | URLSearchParams

    /**
     * We can choose to merge the initial schema with either the default schema (if available)
     * or with the state schema (if available)
     */
    mergeWith?: 'defaultSchema' | 'state'

    /**
     * A function used to merge the initial schema with the state or default schema
     *
     * By default, the `initialParams` overrides keys on the `stateOrDefaultParams`
     */
    mergeFnc?: (
      initialParams: URLSearchParams,
      stateOrDefaultParams: URLSearchParams,
    ) => URLSearchParams
  }

  /**
   * Load data configuration
   */
  loadData?: {
    /**
     * The function to use for fetching the data
     *
     * A query change while a request is in flight supersedes it: the `signal` is aborted
     * and the result of the superseded request is dropped
     *
     * The table's first call has `initial: true`. Its answer may also bring the columns, the layouts and the
     * default layout (`columnsKey`, `layoutsKey`, `defaultLayoutKey`). When applying them changes the query
     * (visible columns, sorting, filters), or the answer has no rows, the table calls `fnc` once more with
     * `initial: false`; otherwise it keeps the first rows. This replaces `loadMetaData`
     */
    fnc?: (payload: ITableFetchPayload<K>, context: { signal: AbortSignal, initial: boolean }) => any | Promise<any>

    /**
     * The key to use for the items from the server response
     */
    payloadKey?: string

    /**
     * The key to use for the total count of items from the server response
     */
    countKey?: string

    /**
     * The key in the first answer that contains the columns
     */
    columnsKey?: string

    /**
     * The key in the first answer that contains the layouts
     */
    layoutsKey?: string

    /**
     * The key in the first answer that contains the default layout
     */
    defaultLayoutKey?: string

    /**
     * When true, the `loadData` fnc will be called immediately on initialization
     * even if there are rows provided through the `rows` prop
     */
    immediate?: boolean

    /**
     * The function that handles the response in case of an error
     */
    onError?: (error: any, res: any, getStore: () => ReturnType<typeof useTableStore>) => void

    /**
     * A function that gets called when the data is fetched
     * You can use this to modify to response to map the data or whatever
     */
    onFetch?: (payload: { res: any, getStore: () => ReturnType<typeof useTableStore> }) => IItem

    /**
     * A function that gets called when the virtual scroll happens
     * This can be useful when you need to handle the `loadMore` logic manually
     *
     * Note: You can explicitly return `false` to prevent the default behavior of fetching more data
     */
    onVirtualScroll?: (payload: {
      getStore: () => ReturnType<typeof useTableStore>
      ev: IVirtualScrollEvent
      isFetchMore: boolean
    }) => void | false | Promise<void | false>
  }

  /**
   * Whether the table is loading
   */
  loading?: boolean

  /**
   * The minimum width of the columns in px (does not apply to `helper` columns)
   */
  minimumColumnWidth?: number

  /**
   * Modifiers are a set of functions that are used to modify the behaviour of the table
   */
  modifiers?: {
    /**
     * When true, the table will automatically save the schema to the local storage
     * on any save to the table (= filter, sort, select, etc.)
     *
     * NOTE: This will override the `uiState.table.autoSaveSchema` value
     */
    autoSaveSchema?: boolean

    /**
     * When true, the table will primarily use the URL to get the proper structure
     * of columns, filters, sorting, etc.
     */
    useUrl?: boolean

    /**
     * When true, the column names will be case insensitive
     */
    caseInsensitive?: boolean

    /**
     * A function that can be used to modify the default schema
     *
     * We may have a situation when we only need to use some parts of the default schema.
     * For example, the default schema uses a filter and fields selection. But we really only
     * need the fields selection. This function can be used to extract whatever is needed.
     *
     * If you return `undefined`, it falls back to the default schema.
     */
    defaultSchemaModifyFnc?: (schema?: string) => string | undefined

    /**
     * Function that extracts the sorting from the URL
     */
    extractSortingFromUrl?: typeof tableExtractSortingFromUrl

    /**
     * Function that extracts the filters from the URL
     */
    extractFiltersFromUrl?: typeof tableExtractFiltersFromUrl

    /**
     * Function that extracts the selected columns from the URL
     */
    extractSelectedColumnsFromUrl?: typeof tableExtractSelectedColumnsFromUrl

    /**
     * Function that extracts the pagination from the URL
     */
    extractPaginationFromUrl?: typeof tableExtractPaginationFromUrl

    /**
     * Function that serializes the sorting from the internal structure to the URL
     */
    serializeSorting?: typeof tableSerializeSorting

    /**
     * Function that serializes the filters from the internal structure to the URL
     */
    serializeFilters?: typeof tableSerializeFilters

    /**
     * Function that serializes the selected columns from the internal structure to the URL
     */
    serializeSelectedColumns?: typeof tableSerializeSelect

    /**
     * Function that serializes the pagination from the internal structure to the URL
     */
    serializePagination?: typeof tableSerializePagination

    /**
     * Function that gets called when the table layout is about to be applied
     *
     * It should return the adjusted `ITableLayout`
     */
    onLayoutApply?: (payload: {
      layout: ITableLayout
      columns: TableColumn<any>[]
      modifiers?: ITableProps['modifiers']
      getStore: () => ReturnType<typeof useTableStore>
    }) => ITableLayout | undefined

    /**
     * Function that saves the table layout
     *
     * Default implementation will save it into the local storage
     */
    saveLayout?: typeof tableSaveLayout

    /**
     * Function that deletes the table layout
     *
     * Default implementation will delete it from the local storage
     */
    deleteLayout?: typeof tableDeleteLayout

    /**
     * Function that builds the URL query params from the serialized data
     */
    buildParams?: typeof tableBuildQueryParams

    /**
     * Function that returns the debounce time for the filter value change
     *
     * This can be used to avoid too many requests to the server when user is
     * modifying the filter value
     */
    filterValueChangeDebounce?: typeof tableFilterValueChangeDebounce

    /**
     * Function that builds the payload for the fetch
     */
    buildFetchPayload?: K

    /**
     * Function that navigates to URL based on the table state
     */
    navigate?: typeof tableNavigate

    /**
     * Function that determines what parts have been saved within the layout, like
     * columns, filters, sorting, etc.
     */
    getLayoutMeta?: typeof tableGetLayoutMeta

    /**
     * A function that gets called when a filter item is changed
     *
     * Use-case: We might need to reset the `value` of the filter when comparator
     * gets changed
     */
    onFilterItemChange?: (payload: {
      item: ITableFilterItem
      change: Partial<ITableFilterItem>
    }) => void

    /**
     * Function that returns the column data that should be saved to the state
     */
    getStateColumnData?: typeof getStateColumnData
  }

  /**
   * When true, the header will not be shown
   */
  noHeader?: boolean

  /**
   * When true, the table will not use the saved state to restore the table
   */
  noState?: boolean

  /**
   * Pagination configuration
   */
  paginationConfig?: {
    /**
     * Whether pagination is enabled
     *
     * NOTE: If pagination is disabled, it is assumed that we're using infinite scroll
     */
    enabled?: boolean

    /**
     * The number of rows to show per page
     */
    pageSize?: number

    /**
     * The options to choose from regarding `pageSize`
     */
    options?: number[]
  }

  /**
   * Query builder items
   */
  queryBuilder?: IQueryBuilderRow[]

  /**
   * The props that should be passed to the QueryBuilder
   */
  queryBuilderProps?: Partial<IQueryBuilderProps>

  /**
   * The maximum number of rows to load
   */
  rowsLimit?: number

  /**
   * Scroller configuration
   */
  scrollerConfig?: Pick<IVirtualScrollerProps<any>, 'rowHeight' | 'overscan' | 'threshold' | 'watchWidth' | 'initialRowsRenderCount' | 'virtualizeColumns'> & {
    /**
     * Optional custom scroller component used by `TableContent`
     */
    scrollerComponent?: any

    /**
     * Extra props forwarded to the selected scroller component
     */
    [key: string]: unknown
  }

  /**
   * The search query
   */
  search?: string

  /**
   * The selected rows
   */
  selection?: ISelection

  /**
   * Row detail: a panel under a row (inside the card in card view) that the `row-detail` slot fills. The slot alone
   * turns it on; the config adds async loading, which rows can open, the trigger and the veto. The open rows are
   * `v-model:expanded-keys`
   */
  rowDetailConfig?: ITableRowDetailConfig<NoInfer<T>, any>

  /**
   * Grouping: how the rows group (`v-model:group-by` holds the levels, `v-model:collapsed-groups` the closed groups)
   */
  groupConfig?: ITableGroupConfig

  /**
   * Selection configuration
   */
  selectionConfig?: {
    /**
     * Whether the table rows should be selectable
     */
    enabled?: boolean

    /**
     * If true, when item is selected, only the `itemKey` will be emitted, not
     * the whole item
     */
    emitKey?: boolean

    /**
     * Function that gets called on row select, returrn `false` to prevent the
     * selection from happening
     */
    onSelect?: (payload: {
      row: NoInfer<ITableLooseRow<T>>
      selection: MaybeRefOrGetter<ISelection>

      /**
       * When true, only given row will should selected, others should be deselected
       */
      isSet?: boolean

      /**
       * Whether the selection is forced
       */
      isForced?: boolean
    }) => void | false | Promise<void | false>

    /**
     * Selection key
     * The key to use for the selection, defaults to table's `rowKey`
     */
    selectionKey?: string

    /**
     * Whether given table row have the selection disabled
     */
    disabled?: ((row: NoInfer<ITableLooseRow<T>>) => boolean)

    /**
     * Function that gets called when the loaded rows are selected/deselected
     * via the header checkbox. Receives those rows (or their keys when emitKey
     * is enabled), or an empty array when deselecting them. Rows selected on
     * other pages stay selected and are not passed.
     */
    onSelectAll?: (rows: any[]) => void

    /**
     * Whether the selection is multi-select
     */
    multi?: boolean
  }

  /**
   * Whether to show separators between the rows and columns
   */
  separator?: 'horizontal' | 'vertical' | 'cell'

  /**
   * Split rows configuration
   *
   * You can use this to split the rows into multiple columns
   * If a breakpoint uses a `count` value > 1, it will automatically switch to the card view
   *
   * Example: [
   *  { breakpoint: 600, count: 2 },
   *  { breakpoint: 1200, count: 3 },
   *  { breakpoint: 1600, count: 1 }
   * ]
   *
   * This would do the following:
   * - On screens smaller than 600px, the rows will be displayed in a single column
   * - On screens between 600px and 1200px, the rows will be displayed in 2 columns
   * - On screens between 1200px and 1600px, the rows will be displayed in 3 columns
   * - On screens larger than 1600px, the rows will be displayed in a single column
   * - On screens smaller than 600px and larger than 1600px (when the number is 1),
   *   the rows will be display based on the `breakpoint` prop
   * - On other screens, the rows will be displayed in card mode
   */
  splitRows?: Array<{ breakpoint: number, count: number }>

  /**
   * Saved settings use the named parent by default, as in 2.3. Set a key
   * explicitly to share settings, or null to keep this table in memory.
   */
  storageKey?: string | null

  /**
   * Link to the detail from page
   */
  to?: (row: NoInfer<ITableLooseRow<T>>, options?: { rowKey?: string }) => NavigationTarget | undefined

  /**
   * Native row link props and anchor attributes
   */
  toLinkProps?: IUILinkProps & AnchorHTMLAttributes

  /**
   * Totals
   */
  totals?: ITableTotal[] | ((payload: {
    tablePayload: ITableFetchPayload<K>
    rows: IItem[]
    getStore: () => ReturnType<typeof useTableStore>
  }) => Promise<ITableTotal[]>)

  /**
   * Whether to show the copy button
   */
  showCopyBtn?: boolean

  /**
   * Classes for the table's parts, merged over the theme (`table.theme.ts`): a class that conflicts with a default
   * replaces it. Per column, use the column's `cellClass` / `cellStyle` / `headerClass` / `headerStyle` /
   * `totalsCellClass` / `totalsCellStyle`
   */
  ui?: ITableUi

  /**
   * Class for one row (a row, or a card in card view), added to `ui.row` / `ui.rowCard`
   */
  rowClass?: (row: NoInfer<T>) => ClassType

  /**
   * Style for one row (a row, or a card in card view)
   */
  rowStyle?: (row: NoInfer<T>) => CSSProperties
}
