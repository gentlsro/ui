import type { Required } from 'utility-types'
import type { CSSProperties } from 'vue'
import type { ExtendedDataType } from '$dataType'
import type { ITableAggregate, ITableGroupColumn } from '../types/table-group.type'
import type { IFormatValueOptions } from '#layers/utilities/app/types/format-value-options.type'
import { ComparatorEnum } from '$comparatorEnum'

// Types
import type { IQueryBuilderRow } from '../../QueryBuilder/types/query-builder-row-props.type'
import type { ITableProps } from '../types/table-props.type'
import type { ITableSortItem } from '../types/table-sort-item.type'
import type { ITableFilterItem } from '../types/table-filter-item.type'
import type { ITableRangeData } from '../types/table-range.type'
import type { ITableDistinctData } from '../types/table-distinct-data.type'

// Functions
import { getDateSimpleValue } from '#layers/utilities/app/composables/useDateUtils'
import type { LegacyTableCellSlot, TableMeasurements } from '../composables/useRenderTemporaryTableCell'

// Components
import DynamicInput from '../../Inputs/DynamicInput/DynamicInput.vue'

const DATE_TYPES = getDateTypes()
const NON_VALUE_COMPARATORS = getNonValueComparators()

function normalizeColumnWidth(width?: string) {
  // Font-relative ch widths resolve differently in header and body cells.
  // Also normalize saved layouts and expressions such as calc(40ch + 8px).
  return !width || /[\d.]ch\b/i.test(width) ? '320px' : width
}

export class TableColumn<T = IItem> {
  /**
   * The name of the column
   */
  name: string | number | Extract<keyof T, string | number>

  /**
   * Function to format the value of the column
   */
  format?: (row: T, value?: any) => any

  /**
   * The data type of the column
   */
  dataType: ExtendedDataType = 'string'

  /**
   * Label of the column
   */
  label?: string | (() => string)

  /**
   * Initial width of the column. Defaults to 320px.
   * Unsupported ch widths fall back to the default during construction.
   */
  width: string

  /**
   * The field to use for the column
   */
  field: ObjectKey<T, true>

  /**
   * When true, the column label will not be shown in the header
   */
  hideLabel?: boolean

  /**
   * Whether the column is filterable
   */
  filterable = true

  /**
   * Whether the column is reorderable
   */
  reorderable = true

  /**
   * Whether the column is resizable
   */
  resizable = true

  /**
   * Whether the column is sortable
   */
  sortable = true

  /**
   * Whether the column is local (ie. not part of the database)
   * As a result, when using this column, it will not be automatically added to the
   * fetch query
   */
  local?: boolean

  /**
   * When true, the column will always be visible in the table
   */
  alwaysVisible?: boolean

  /**
   * When provided, the `select` will be extended with these fields
   */
  needsFields?: string[]

  /**
   * When true, the column label will be shown in the help button in the
   * search input of the table
   *
   * @default false
   */
  searchable?: boolean

  /**
   * We might need to filter by a different field than the one displayed,
   * this property is used for that
   */
  filterField?: string

  /**
   * When true, the column will be not editable
   */
  noEdit?: boolean | ((row: T) => boolean)

  /**
   * When true, the column will be hidden in the table
   */
  hidden?: boolean

  /**
   * When true, the column will not be present in the column selection, query builder,
   * it will not be filterable or sortable, and will not be generally modifiable through UI
   *
   */
  nonInteractive?: boolean

  /**
   * When true, the column will not have a copy button
   */
  noCopyBtn?: boolean

  /**
   * The column's original width
   *
   * Is used to potentially reset the column's width
   *
   * NOTE: Do not set this manually
   */
  originalWidth: string

  /**
   * Whether the column was given no width, so a `fill` autofit may size it to its content
   * (a column with a width keeps it: px as given, a percentage as its share of the table)
   */
  autoWidth: boolean

  /**
   * When true, the column will always be included in the `select` query
   *
   * Does not mean that it needs to be visible in the table!
   */
  alwaysSelected = false

  /**
   * When provided, the cell will contain a link to the provided route
   */
  link?: (row: T) => string | undefined | false

  /**
   * The link's props
   *
   * Usage: passing `target` or `rel` props to the link
   */
  linkProps?: Record<string, any>

  /**
   * The column's minimum width in px
   */
  minWidth?: number

  /**
   * Where the column's values sit: `end` (right) or `start` (left). Defaults to `end` for numeric data types, so
   * digits line up; set `start` for a numeric column that shows text (e.g. a key shown by its row's name)
   */
  align?: 'start' | 'end'

  /**
   * When true, the column cannot be frozen
   *
   * NOTE: You probably don't want to set this manually
   */
  noFreeze?: boolean

  /**
   * Frozen columns are columns that are always visible
   *
   * NOTE: You probably don't want to set this manually
   */
  frozen?: boolean

  // Grouping
  /**
   * Whether the Group by menu offers the column. Default: every data column that is not `nonInteractive`
   */
  groupable?: boolean

  /**
   * How the column's values group: a list replaces the defaults of its data type, a function edits them
   */
  groupings?: ITableGroupColumn<T>['groupings']

  /**
   * The column's value in group rows and card headings (`'SUM'`, `'AVERAGE'`, ..., or your own)
   */
  aggregate?: ITableAggregate<T>

  // Filtering
  /**
   * Currently used filters
   */
  filters: FilterItem<T>[] = []

  /**
   * Filters that will be merged with the ones from URL / saved meta
   */
  filtersPredefined?: FilterItem<T>[]

  /**
   * For some comparators, we should be using a specific component
   *
   * For example, when using `in` or `not.in` we should use a multi-select
   * with autocompletion and stuff
   */
  filterComponent?: {
    /**
     * The component to use for the filter
     */
    component: any

    /**
     * The props to pass to the component
     */
    props?: IItem | ((filterItem: ITableFilterItem, column: TableColumn) => IItem)

    /**
     * A set of comparators for which the filter should be used
     *
     * NOTE: If an empty array is provided, the filter will be used for all the comparators!
     */
    comparators: ComparatorEnum[]

    /**
     * We can adjust how the value behaves when it's being edited
     */
    valueFormatter?: {
      getter: (value: any) => any
      setter: (value: any) => void
    }

    /**
     * The icon to use for the input
     */
    icon?: string

    /**
     * A debounce time for the filter trigger
     */
    debounceFilterTriggerMs?: number
  }

  /**
   * Usage: when we need to pass props to the "default" filter component
   */
  filterComponentProps?: IItem | ((filterItem: ITableFilterItem, column: TableColumn) => IItem)

  /**
   * The component to use for editing the actual value in the table
   */
  editComponent?: {
    /** Omit to use the default editor with a custom save handler. */
    component?: any
    props?: Record<string, any> | ((payload: { row: T, column: TableColumn }) => Record<string, any>)

    /**
     * A function that is called when the cell is saved
     *
     * Return the new row or a promise for it. A rejection preserves the draft.
     */
    onSave?: (row: any, column?: TableColumn, originalRow?: any) => IItem | Promise<IItem>
    /** Called after the returned changes pass conflict checks and are applied. */
    onSaved?: (row: IItem, column: TableColumn) => void
  }

  /**
   * The component to use for displaying the value in the table
   */
  displayComponent?: {
    component: any
    props?: Record<string, any> | ((payload: { row: T, column: TableColumn }) => Record<string, any>)
  }

  /**
   * The default component used for editing
   */
  get _editComponent() {
    if (this.editComponent?.component) {
      return this.editComponent
    }

    return {
      component: markRaw(DynamicInput),
      props: this.editComponent?.props,
    }
  }

  /**
   * The initial comparator
   */
  comparator = ComparatorEnum.STARTS_WITH

  /**
   * If used, these will be the only available comparators
   */
  comparators?: ComparatorEnum[]

  /**
   * These are comparators that will be added to the default ones
   */
  extraComparators?: ComparatorEnum[]

  /**
   * The value client-side filtering compares, read from the row (defaults to the field's value, then `format`)
   */
  filterFormat?: (row: T) => any

  /**
   * Formats a filter's value in its labels (the filter chip, the query builder, the header tooltip),
   * called like `format`; defaults to `format`
   */
  filterLabelFormat?: (
    row: T,
    value: any,
    options?: Pick<IFormatValueOptions, 'dataType' | 'emptyValue' | 'comparator'>,
  ) => any

  /**
   * Clears all the filters
   */
  clearFilters() {
    this.filters = this.filters.filter(filter => !!filter.nonInteractive)
  }

  /**
   * Miscellanous data that can be used for anything
   */
  misc?: IItem

  /**
   * Function to inject the `filterDbQuery` getter to customize it
   */
  customDbQueryFnc?: (filterItem: FilterItem<T>, query: IItem) => IItem | undefined

  /**
   * Returns only the filters with a valid `comparator` and `value`
   */
  get filterDbQuery() {
    if (!this.filters.length) {
      return []
    }

    // Filter must have a comparator and value to be considered valid
    const validFilters = this.filters.filter(filter => {
      if (Array.isArray(filter.value)) {
        return filter.comparator && filter.value.length
      }
      const isNonValueComparator = NON_VALUE_COMPARATORS.includes(
        filter.comparator,
      )

      return filter.comparator && (!isNil(filter.value) || isNonValueComparator)
    })

    if (!validFilters.length) {
      return []
    }

    return validFilters
  }

  /**
   * Returns the `filteredKeys` for all the filters
   */
  get filteredKeys() {
    return this.filters.reduce((agg, filter) => {
      Object.assign(agg, filter.filteredKeys)

      return agg
    }, {})
  }

  // Sorting
  sort?: 'asc' | 'desc'

  /**
   * The sort order (for multi-sort)
   */
  sortOrder?: number

  /**
   * When merging columns from the state and the original table columns,
   * the state columns order should be preserved, this is used for that
   */
  _internalSort?: number

  /**
   * When sorting in the filter dropdown, we can use different formatting than in the table
   */
  sortFormat?: (row: T) => string | number | boolean

  get sortDbQuery(): ITableSortItem | undefined {
    if (!this.sort) {
      return undefined
    }

    return {
      field: this.field,
      direction: this.sort,
      sortOrder: this.sortOrder,
      filterField: this.filterField,
    }
  }

  /**
   * Function to get distinct data for the filter dropdown
   * Usage: For getting distinct values from the server
   */
  getDistinctData?: (
    col: TableColumn<T>,
  ) => Promise<ITableDistinctData[]> | ITableDistinctData[]

  /**
   * Values (including duplicates) or { min, max, count?, histogram? } before pagination. The range
   * preview omits this column's editable filters but keeps fixed constraints.
   * Without a provider only complete local rows are used. Return null for unknown bounds.
   */
  getRangeValues?: (context: {
    search: string
    queryBuilder: IQueryBuilderRow[]
    columnFilters: FilterItem<T>[]
  }) => ITableRangeData | null | Promise<ITableRangeData | null>

  /** One-click inclusive intervals. Use numbers, ISO calendar dates or HH:mm times. */
  quickFilterRanges?: readonly { label: string, from?: number | string, to?: number | string }[]

  // Styling
  /**
   * Style applied to the header cell
   */
  headerStyle: CSSProperties = {}

  /**
   * Class applied to the header cell
   */
  headerClass?: ClassType

  /**
   * Class applied to the cell
   */
  cellClass?: ClassType | ((row: T) => ClassType)

  /**
   * Style applied to the cell
   */
  cellStyle: CSSProperties | ((row: T) => CSSProperties) = {}

  /**
   * Style applied to the totals cell
   */
  totalsCellStyle: CSSProperties = {}

  /**
   * Class applied to the totals cell
   */
  totalsCellClass?: ClassType

  // Helpers
  /**
   * Helper cols are non-data columns like selection checkboxes, groups, etc...
   *
   * NOTE: helper cols will not be ordered based on URL or schema
   */
  isHelperCol = false

  /**
   * When `false`, the autofit width will be calculated based on all the rows,
   * not just the longest in terms of text
   */
  autofitLongestText = true

  /**
   * Returns a "resolved" label
   *
   * ~ If `hideLabel` is `true`, it will return an empty string
   */
  get _label() {
    return this.hideLabel
      ? ''
      : typeof this.label === 'function' ? this.label() : (this.label ?? '')
  }

  /**
   * Gets the width in px (returns a number)
   */
  getWidth(scope: ParentNode = document) {
    // Compared as text, not through a selector: a field name may hold quotes, brackets or control characters
    const el = Array.from(scope.querySelectorAll('[data-column]'))
      .find(item => item.getAttribute('data-column') === this.field)

    if (!el) {
      return 0
    }

    const width = getComputedStyle(el).getPropertyValue('width')
    const widthPx = Number(stringToFloat(width) || 0)

    return widthPx
  }

  /**
   * Returns the width of the column in px
   *
   * NOTE: Do not set this manually
   */
  _width: number = 0

  setDataType(dataType?: ExtendedDataType, defaultComparator?: ComparatorEnum) {
    this.dataType = dataType || 'string'
    this.comparator = defaultComparator ?? getDefaultComparatorByDataType(dataType)
  }

  /**
   * Measures the width (px) the column's content and its header need, borders included (`undefined` when the
   * measurement host is gone, e.g. on the server or after the table unmounted)
   */
  async measure(payload: {
    rows: any[]
    measurements?: TableMeasurements
    /** VDOM slot from the 2.3 API. */
    slotRenderFnc?: LegacyTableCellSlot
    ui?: ITableProps['ui']
    rowsLimit?: number
  }) {
    const { rows, measurements, slotRenderFnc, ui, rowsLimit = 80 } = payload
    const host = measurements ?? tryUseNuxtApp()?.$legacyTableMeasurements

    if (!host) {
      return
    }

    const { getCellWidth, getHeaderWidth } = host
    const sample = (rows || []).slice(0, rowsLimit).map((row, index) => ({ row, index }))
    let content = 0

    // The few rows with the longest text as shown: in a proportional font the longest by characters is not always
    // the widest ("41,140.25" against "18,150.4"). With `autofitLongestText = false`, every row of the sample
    const measured = this.autofitLongestText
      ? sample
          .map(item => ({ ...item, chars: String(this.formatForWidth(item.row) ?? '').length }))
          .sort((a, b) => b.chars - a.chars)
          .slice(0, 3)
      : sample

    for (const { row, index } of measured) {
      const width = await getCellWidth({ row, col: this, index, slotRenderFnc, ui })

      if (width === undefined) {
        return
      }

      content = Math.max(content, width)
    }

    // (a little tolerance for the longest-text guess)
    if (this.autofitLongestText && sample.length) {
      content += 4
    }

    const header = await getHeaderWidth(this, ui)

    if (header === undefined) {
      return
    }

    return {
      content: content + 1, // + 1 for the border
      header: header + 1, // + 1 for the border
    }
  }

  /**
   * The cell's text as the table shows it
   */
  formatForWidth(row: T, localeIso?: string) {
    return formatValue(this.valueGetter(row), row, { format: this.format, dataType: this.dataType, comparator: this.comparator, localeIso })
  }

  async autoFit(payload: {
    rows: any[]
    measurements?: TableMeasurements
    /** VDOM slot from the 2.3 API. */
    slotRenderFnc?: LegacyTableCellSlot
    tableMinColWidth: number
    autofitConfig?: ITableProps['autoFit']
    ui?: ITableProps['ui']
  }) {
    const { rows, measurements, slotRenderFnc, tableMinColWidth = 80, autofitConfig, ui } = payload

    if (!this.resizable) {
      return
    }

    const {
      maxColumnWidthChars = 100,
      rowsLimit = 80,
      mode = 'fit-with-header',
    } = autofitConfig ?? getComponentProps('table').autoFit()

    const considerHeader = mode === 'fit-with-header'
    const measuredSizes = await this.measure({ rows, measurements, slotRenderFnc, ui, rowsLimit })

    if (!measuredSizes) {
      return
    }

    const { content, header } = measuredSizes

    const colMinWidth = Math.min(
      Math.max(
        tableMinColWidth,
        this.minWidth || 0,
        considerHeader ? header : 0,
        rows?.length ? content : 0,
      ),

      // When autofitting, we don't want to go over some predefined (arbitrary) value
      maxColumnWidthChars * 6 + 20,
    )

    this.width = `${Math.ceil(colMinWidth)}px`
  }

  /**
   * Toggles freezing at this column; only one column is frozen at a time.
   * The sticky offsets of it and the columns before it are derived by the table
   * store (`frozenOffsets`) from their current widths
   */
  freeze(columns: TableColumn[]) {
    const isFrozen = this.frozen

    columns.forEach(col => col.frozen = false)
    this.frozen = !isFrozen
  }

  /**
   * Function that defines how do we access a value for this column
   * for a specific row
   */
  valueGetter(row: T) {
    return get(row, this.field) as any
  }

  constructor(col: Required<Partial<TableColumn<T>>, 'field'>) {
    this.name = col.name ?? col.field
    this.format = col.format
    this.filterable = col.filterable ?? true
    this.dataType = col.dataType ?? this.dataType
    this.label = col.label
    this.field = col.field
    this.filterField = col.filterField || this.field
    this.width = normalizeColumnWidth(col.width)
    this.originalWidth = normalizeColumnWidth(col.originalWidth ?? this.width)
    this.autoWidth = col.autoWidth ?? !col.width
    this.minWidth = col.minWidth
    this.align = col.align
    this.hideLabel = col.hideLabel
    this.sortable = col.sortable ?? true
    this.searchable = col.searchable ?? false
    this.hidden = col.hidden ?? false
    this.alwaysSelected = col.alwaysSelected ?? false
    this.nonInteractive = col.nonInteractive
    this.link = col.link
    this.linkProps = col.linkProps
    this.noFreeze = col.noFreeze
    this.frozen = col.frozen
    this.autofitLongestText = col.autofitLongestText ?? true
    this.needsFields = col.needsFields
    this.local = col.local ?? false
    this.alwaysVisible = col.alwaysVisible ?? false
    this.noCopyBtn = col.noCopyBtn ?? false
    this.displayComponent = col.displayComponent

    // Grouping
    this.groupable = col.groupable
    this.groupings = col.groupings
    this.aggregate = col.aggregate

    // Editing
    this.noEdit = col.noEdit
    this.editComponent = col.editComponent
    this.isHelperCol = col.isHelperCol ?? this.isHelperCol

    // Filtering
    this.filters = col.filters ? col.filters.map(f => new FilterItem(f)) : []
    this.filtersPredefined = col.filtersPredefined?.map(f => new FilterItem(f)) ?? []
    this.filterComponent = col.filterComponent
    this.comparators = col.comparators
    this.comparator = col.comparator || this.comparator
    this.extraComparators = col.extraComparators
    this.customDbQueryFnc = col.customDbQueryFnc
    this.filterFormat = col.filterFormat
    this.filterLabelFormat = col.filterLabelFormat
    this.getDistinctData = col.getDistinctData
    this.getRangeValues = col.getRangeValues
    this.quickFilterRanges = col.quickFilterRanges
    this.valueGetter = col.valueGetter ?? this.valueGetter
    this.filterComponentProps = col.filterComponentProps ?? this.filterComponentProps

    this.reorderable = col.reorderable ?? this.reorderable
    this.resizable = col.resizable ?? this.resizable

    this.setDataType(col.dataType, col.comparator)

    // Sorting
    this.sort = col.sort
    this.sortOrder = col.sortOrder
    this.sortFormat = col.sortFormat
    this._internalSort = col._internalSort

    if (DATE_TYPES.includes(this.dataType) && !this.sortFormat) {
      this.sortFormat = (row: T) => {
        return getDateSimpleValue(get(row, this.field) as Datetime)
      }
    }

    // Styling
    this.cellClass = col.cellClass
    this.cellStyle = col.cellStyle || this.cellStyle
    this.headerStyle = col.headerStyle || this.headerStyle
    this.headerClass = col.headerClass
    this.totalsCellStyle = col.totalsCellStyle || this.totalsCellStyle
    this.totalsCellClass = col.totalsCellClass || 'items-center justify-center'

    this.misc = col.misc
  }
}
