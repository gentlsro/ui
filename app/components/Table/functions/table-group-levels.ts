// Types
import type {
  ITableGroup,
  ITableGroupColumn,
  ITableGrouping,
  ITableGroupLevel,
  ITableGroupOrderBy,
  ITableGroupResult,
} from '../types/table-group.type'
import type { ITableSortItem } from '../types/table-sort-item.type'

// Functions
import { tableResolveGrouping } from './table-groupings'
import type { ITableFilterItem } from '../types/table-filter-item.type'

/** Default `groupConfig.maxLevels` */
export const TABLE_GROUP_MAX_LEVELS = 3

/** Why `tableNormalizeGroupLevels` dropped a level, or (`unknown-order`) reset its `orderBy` to `'key'` */
export type ITableGroupLevelIssue = {
  level: ITableGroupLevel
  reason: 'unknown-field' | 'unknown-by' | 'duplicate' | 'max-levels' | 'unknown-order'
}

export type ITableResolvedGroupLevel<T = IItem> = {
  def: Required<ITableGroupLevel>
  column: ITableGroupColumn<T>
  grouping: ITableGrouping<T>
}

export type ITableGroupLevelOptions = { maxLevels?: number }

function resolveOrderBy<T>(orderBy: unknown, columns: readonly ITableGroupColumn<T>[]): ITableGroupOrderBy | undefined {
  if (orderBy == null || orderBy === 'key') {
    return 'key'
  }

  if (orderBy === 'count') {
    return 'count'
  }

  const field = typeof orderBy === 'object' ? (orderBy as { field?: unknown }).field : undefined

  return typeof field === 'string' && columns.some(column => column.field === field && column.aggregate)
    ? { field }
    : undefined
}

export function tableResolveGroupLevels<T = IItem>(
  levels: readonly ITableGroupLevel[] | undefined,
  columns: readonly ITableGroupColumn<T>[],
  options: ITableGroupLevelOptions = {},
): { levels: ITableResolvedGroupLevel<T>[], issues: ITableGroupLevelIssue[] } {
  const maxLevels = options.maxLevels ?? TABLE_GROUP_MAX_LEVELS
  const resolved: ITableResolvedGroupLevel<T>[] = []
  const issues: ITableGroupLevelIssue[] = []

  for (const level of levels ?? []) {
    const column = columns.find(candidate => candidate.field === level.field && !candidate.isHelperCol)

    if (!column) {
      issues.push({ level, reason: 'unknown-field' })
      continue
    }

    const grouping = tableResolveGrouping(column, level.by ?? 'value')

    if (!grouping) {
      issues.push({ level, reason: 'unknown-by' })
      continue
    }

    if (resolved.some(other => other.def.field === level.field && other.def.by === grouping.id)) {
      issues.push({ level, reason: 'duplicate' })
      continue
    }

    if (resolved.length >= maxLevels) {
      issues.push({ level, reason: 'max-levels' })
      continue
    }

    let orderBy = resolveOrderBy(level.orderBy, columns)

    if (!orderBy) {
      issues.push({ level, reason: 'unknown-order' })
      orderBy = 'key'
    }

    const direction = level.direction === 'desc' ? 'desc' : 'asc'

    resolved.push({ def: { field: level.field, by: grouping.id, direction, orderBy }, column, grouping })
  }

  return { levels: resolved, issues }
}

/**
 * The levels the Table uses, every field set: a level whose column is missing or does not offer its `by`, a second
 * `field:by`, and levels past `maxLevels` (default 3) are dropped; an `orderBy` that names no aggregated column
 * becomes `'key'`. `issues` lists each, for a dev warning
 */
export function tableNormalizeGroupLevels<T = IItem>(
  levels: readonly ITableGroupLevel[] | undefined,
  columns: readonly ITableGroupColumn<T>[],
  options: ITableGroupLevelOptions = {},
): { levels: Required<ITableGroupLevel>[], issues: ITableGroupLevelIssue[] } {
  const result = tableResolveGroupLevels(levels, columns, options)

  return { levels: result.levels.map(level => level.def), issues: result.issues }
}

export function tableGroupSortPlan<T>(levels: readonly ITableResolvedGroupLevel<T>[]) {
  const items: ITableSortItem[] = []
  let sorted = true

  for (const { def, column, grouping } of levels) {
    if (!grouping.monotonic || def.orderBy !== 'key') {
      sorted = false
      continue
    }

    const existing = items.find(item => item.field === def.field)

    if (existing) {
      // `started:year.desc` › `started:month.asc`: the second sort on one field orders nothing
      sorted &&= existing.direction === def.direction
      continue
    }

    items.push({
      field: def.field,
      direction: def.direction,
      ...(column.filterField ? { filterField: column.filterField } : {}),
    })
  }

  return { items, sorted }
}

/**
 * The sort items the levels put first in the fetch payload's sort: one per field for each level whose grouping is
 * `monotonic` and whose `orderBy` is `'key'`, so pages arrive in group order. Cyclic groupings and count or aggregate
 * orders add none
 */
export function tableGroupSortItems<T = IItem>(
  levels: readonly ITableGroupLevel[] | undefined,
  columns: readonly ITableGroupColumn<T>[],
  options: ITableGroupLevelOptions = {},
): ITableSortItem[] {
  return tableGroupSortPlan(tableResolveGroupLevels(levels, columns, options).levels).items
}

/** Whether the query's order is the group order at every level (every level adds or repeats a sort item) */
export function tableGroupLevelsSorted<T = IItem>(
  levels: readonly ITableGroupLevel[] | undefined,
  columns: readonly ITableGroupColumn<T>[],
  options: ITableGroupLevelOptions = {},
): boolean {
  return tableGroupSortPlan(tableResolveGroupLevels(levels, columns, options).levels).sorted
}

/** The sort: the levels' items, then the column sort without the fields the levels already sort */
export function tableMergeGroupSort(
  groupItems: readonly ITableSortItem[],
  sort: readonly ITableSortItem[],
): ITableSortItem[] {
  return [...groupItems, ...sort.filter(item => !groupItems.some(groupItem => groupItem.field === item.field))]
}

/**
 * A group as filters (server mode, `tableData.groupFilters`): each level's `toFilter(key)` along its path, ANDed.
 * `undefined` when a level's column or grouping is gone or has no `toFilter` (a custom grouping without one)
 */
export function tableGroupFilter<T = IItem>(
  group: Pick<ITableGroup<T>, 'path'>,
  columns: readonly ITableGroupColumn<T>[],
  ctx: { timeZone: string },
): ITableFilterItem[] | undefined {
  const filters: ITableFilterItem[] = []

  for (const item of group.path) {
    const column = columns.find(candidate => candidate.field === item.field && !candidate.isHelperCol)
    const grouping = column && tableResolveGrouping(column, item.by)

    if (!column || !grouping?.toFilter) {
      return undefined
    }

    filters.push(...grouping.toFilter(item.key, column, ctx))
  }

  return filters.length ? filters : undefined
}

export function tableGroupLabel<T>(payload: {
  group: ITableGroup<T>
  result: ITableGroupResult | undefined
  grouping: ITableGrouping<T>
  column: ITableGroupColumn<T>
  parent: ITableGroup<T> | undefined
  options: { emptyLabel: string, locale?: string }
}): string {
  const { group, result, grouping, column, parent, options } = payload

  if (result?.label != null) {
    return result.label
  }

  if (group.key == null) {
    return options.emptyLabel
  }

  if (!grouping.keyLabel) {
    return String(group.key)
  }

  const first = group.rows[0]

  return grouping.keyLabel(group.key, {
    level: group.level,
    count: group.count,
    parent,
    locale: options.locale,
    column,
    row: first,
    // A group with no loaded row has nothing to give a column's `format`
    ...(column.format && first ? { format: (value: unknown) => column.format!(first, value) } : {}),
  })
}

/**
 * The ids of groups the Table has not seen that start collapsed (`groupConfig.defaultExpanded`): none for `true`
 * (default), all for `false`, those below level `n` for a number `n` (levels 1…n open)
 */
export function tableDefaultCollapsedGroups(
  groups: readonly Pick<ITableGroup, 'id' | 'level'>[],
  options: { seen: ReadonlySet<string>, defaultExpanded?: boolean | number },
): string[] {
  const { seen, defaultExpanded = true } = options

  if (defaultExpanded === true) {
    return []
  }

  const deepestOpen = defaultExpanded === false ? 0 : defaultExpanded

  return groups.filter(group => !seen.has(group.id) && group.level > deepestOpen).map(group => group.id)
}
