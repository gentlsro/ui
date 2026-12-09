// Types
import type { ExtendedDataType } from '$dataType'
import type { ITableFilterItem } from './table-filter-item.type'

// Grouping, ported from gentl-solid (`docs/table-detail-grouping.md` §3): levels are plain data (the URL, layouts,
// the stored state and the fetch payload carry them), the functions live on the column's groupings.

/** A group's key at one level: what a grouping makes of a value */
export type ITableGroupKey = string | number | boolean | null

/** A built-in grouping id, or a column's own */
export type ITableGroupBy
  = | 'value'
    | 'year'
    | 'quarter'
    | 'month'
    | 'week'
    | 'day'
    | 'hour'
    | 'quarterOfYear'
    | 'monthOfYear'
    | 'dayOfWeek'
    | 'firstLetter'
    | `band:${number}`
    | (string & {})

/** How a level orders its groups: by key, by row count, or by a column's `aggregate` */
export type ITableGroupOrderBy = 'key' | 'count' | { field: string }

/** One level of `groupBy` */
export type ITableGroupLevel = {
  field: string
  /** Default `'value'`. The same field may appear again with another `by` */
  by?: ITableGroupBy
  /** Default `'asc'` */
  direction?: 'asc' | 'desc'
  /** Default `'key'`. `{ field }`: that column's `aggregate` */
  orderBy?: ITableGroupOrderBy
}

/** A column's value in group rows and card headings */
export type ITableAggregateSummary = 'COUNT' | 'SUM' | 'MEDIAN' | 'AVERAGE' | 'MIN' | 'MAX'

export type ITableAggregate<T = IItem>
  = | ITableAggregateSummary
    | {
      summary: ITableAggregateSummary | ((rows: readonly T[], column: ITableGroupColumn<T>) => unknown)
      /** The caption ("avg") and the start of the cell's accessible name. Default by summary */
      label?: string | (() => string)
      /** Default: the column's `format` */
      format?: (value: unknown) => unknown
    }

/** The column fields grouping reads: a `TableColumn` is one */
export type ITableGroupColumn<T = IItem> = {
  field: string
  label?: string | (() => string)
  format?: (row: T, value?: any) => any
  filterField?: string
  isHelperCol?: boolean
  nonInteractive?: boolean
  dataType?: ExtendedDataType
  groupable?: boolean
  groupings?: ITableGrouping<T>[] | ((defaults: ITableGrouping<T>[]) => ITableGrouping<T>[])
  aggregate?: ITableAggregate<T>
}

/** What a grouping's `keyLabel` gets */
export type ITableGroupLabelContext<T = IItem> = {
  /** 1-based */
  level: number
  count: number
  /** The enclosing group; its `path` holds every ancestor's field, grouping and key */
  parent?: ITableGroup<T>
  locale?: string
  column: Pick<ITableGroupColumn<T>, 'field' | 'label' | 'dataType' | 'filterField'>
  /** The group's first loaded row */
  row?: T
  /** The column's `format` for this group's first row, when the column has one */
  format?: (value: unknown) => unknown
}

/** How a column's values become group keys */
export type ITableGrouping<T = IItem> = {
  id: ITableGroupBy
  /** In the menu and the chip: "Year" */
  label: string | (() => string)
  /** The built-ins' translation key (`table.granularity.*`), used before `label` */
  labelKey?: string
  /** Values for `labelKey` */
  labelParams?: Record<string, unknown>
  /**
   * The key from the column's value. Values of date data types arrive as Temporal in the Table's `timeZone`:
   * `datetime` as `ZonedDateTime`, `date` as `PlainDate`, `yearMonth` as `PlainYearMonth` (`null` when unreadable).
   * `null`, `undefined`, `''` and `NaN` are the empty group
   */
  key: (value: unknown, row: T) => ITableGroupKey | undefined
  /** The group row's text. Default: the key */
  keyLabel?: (key: ITableGroupKey, ctx: ITableGroupLabelContext<T>) => string
  /** Key order for `direction: 'asc'`. Default: numbers, then text by collation; the empty group is always last */
  compare?: (a: ITableGroupKey, b: ITableGroupKey) => number
  /** Sorting by the raw field orders the keys (value, date truncations, bands): the level goes first in the sort */
  monotonic?: boolean
  /**
   * One group as filters, ANDed with the request's column filters: server mode loads its child groups and rows with
   * them (`tableData.groupFilters`). The built-ins throw a `RangeError` for a key they cannot have made
   */
  toFilter?: (
    key: ITableGroupKey,
    column: Pick<ITableGroupColumn<T>, 'field' | 'filterField' | 'dataType'>,
    ctx: ITableGroupFilterContext,
  ) => ITableFilterItem[]
}

/** What a grouping's `toFilter` gets */
export type ITableGroupFilterContext = {
  /** The Table's time zone: a date span's wall-clock bounds are placed in it */
  timeZone: string
}

export type ITableGroupPathItem = { field: string, by: ITableGroupBy, key: ITableGroupKey }

/** A group as the group rows and the exposed methods see it */
export type ITableGroup<T = IItem> = {
  /** `started:year=2024/started:month=2024-11` */
  id: string
  /** 1-based */
  level: number
  levelDef: Required<ITableGroupLevel>
  key: ITableGroupKey
  label: string
  /** The server's count when known, else the loaded rows' */
  count: number
  /** More rows may still join (infinite scroll): "14+ rows", aggregates `≈` */
  partial: boolean
  /** Its first rows were on an earlier page */
  continued: boolean
  /** Paginated without the server's count: `count` is this page's rows ("9 on this page") */
  onPage: boolean
  /** Loaded rows, collapsed descendants included */
  rows: T[]
  /** By field: `column.aggregate` over `rows`, or the server's value */
  aggregates: Record<string, unknown>
  path: ITableGroupPathItem[]
  parentId?: string
}

/** A group from the server (`groups` in the loadData answer) */
export type ITableGroupResult = {
  /** Keys from level 1 to this group's level */
  path: ITableGroupKey[]
  label?: string
  count: number
  /** One per aggregated field */
  aggregates?: { field: string, value: unknown }[]
}

/** `groupConfig`: how the Table groups its rows */
export type ITableGroupConfig = {
  /** Levels `groupBy` may hold; the later ones are dropped (dev warning). Default 3 */
  maxLevels?: number
  /**
   * Whether a group the Table has not shown yet starts open: `true` (default), `false` (every new group collapsed),
   * or the deepest level that opens (`1`: level 1 open, the deeper levels collapsed). The Table adds the ids that
   * start collapsed to `collapsedGroups`; a group the user opened stays open
   */
  defaultExpanded?: boolean | number
  /** The group row's row count ("9 rows", "14+ rows", "9 on this page"). Default true */
  showCount?: boolean
  /** The aggregate's caption ("avg") before its value in group rows. Default false */
  showAggregateLabel?: boolean
  /**
   * The group row of the lines at the top stays pinned while they scroll by (row view; one row at a time, nested
   * levels do not stack). Default true; `false` lets the group rows scroll away with their rows
   */
  sticky?: boolean
  /**
   * Where the groups come from. `'local'` (default): from the loaded rows. `'server'` (with `loadData.fnc` and
   * `loadGroups`): level 1 from `loadGroups(payload, { path: [] })`; opening a group loads its child groups the same
   * way or, at the last level, its rows through `loadData.fnc` with the group's filters added to
   * `tableData.columnFilters` (also `tableData.groupFilters` and `group: { path, filters }`) and
   * `pagination: { skip, take: groupPageSize }` ("Load more" asks for the next slice). Pagination and infinite scroll
   * are off while grouped this way, and new groups start collapsed unless `defaultExpanded` is set
   */
  mode?: 'local' | 'server'
  /**
   * Server mode: one level of groups under `ctx.path`, in display order (the Table does not sort them). Below level 1,
   * the payload's filters are narrowed to that path, as for the rows' loads. Each result's `path` holds the keys from
   * level 1 down to its own (a result with only its own key is placed under `ctx.path`)
   */
  loadGroups?: (payload: any, ctx: ITableLoadGroupsContext) => Promise<ITableGroupResult[]>
  /** Server mode: rows per load of a group at the last level. Default 100 */
  groupPageSize?: number
}

/** `groupConfig.loadGroups`' context */
export type ITableLoadGroupsContext = {
  /** The parent group, outermost level first; `[]` asks for level 1 */
  path: ITableGroupPathItem[]
  /** Aborted when the query changes before the answer lands; the answer is then dropped */
  signal: AbortSignal
}
