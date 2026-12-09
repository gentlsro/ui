// Types
import type {
  ITableGroup,
  ITableGroupColumn,
  ITableGrouping,
  ITableGroupKey,
  ITableGroupLevel,
  ITableGroupPathItem,
  ITableGroupResult,
} from '../types/table-group.type'
import type { ITableGroupLevelOptions, ITableResolvedGroupLevel } from './table-group-levels'

// Functions
import { tableColumnValue, tableCompareAggregateValues, tableComputeAggregate } from './table-group-aggregate'
import { tableCompareGroupKeys, tableEncodeGroupKey, tableGroupId, tableNormalizeGroupKey } from './table-group-key'
import { tableGroupLabel, tableGroupSortPlan, tableResolveGroupLevels } from './table-group-levels'
import { tableGroupValueKind, tableToGroupValue } from './table-group-value'

// The body's lines while grouped (as gentl-solid's `table-group-model.ts`): group rows, then their child groups or
// rows. Without levels the lines are the rows, so the ungrouped Table is the same path.

/** One line of the body: a row, a chunk of cards (card view) or a group row. `first` is a row's index in the rows */
export type ITableGroupLine<T = IItem>
  = | { kind: 'row', row: T, first: number }
  /** `indexes`: each card's row index (a group's rows need not be adjacent) */
    | { kind: 'cards', rows: T[], first: number, indexes: number[] }
    | { kind: 'group', group: ITableGroup<T> }
  /** Server mode: under a group whose child groups or rows are loading, failed (Retry) or not all loaded (Load more) */
    | { kind: 'more', group: ITableGroup<T>, status: 'loading' | 'error' | 'more', left?: number }

export type ITableGroupLines<T = IItem> = {
  lines: ITableGroupLine<T>[]
  /** The line of each loaded row; `-1` inside a collapsed group */
  lineOfRow: Int32Array
  /** Each loaded row's position among the rows the lines show (0-based, in line order); `-1` inside a collapsed group */
  rowPosition: Int32Array
  /** Each group's place among its siblings (1-based `position` of `size`), for `aria-posinset` / `aria-setsize` */
  siblings: Map<string, { position: number, size: number }>
  /** Every group, depth first in line order: collapsed ones and their descendants included */
  groups: ITableGroup<T>[]
  levels: Required<ITableGroupLevel>[]
}

export type ITableGroupLinesOptions<T = IItem> = ITableGroupLevelOptions & {
  columns: readonly ITableGroupColumn<T>[]
  /** The Table's time zone: date keys are taken in it */
  timeZone: string
  locale?: string
  /** The empty group's label */
  emptyLabel: string
  /** Collapsed group ids */
  collapsed?: ReadonlySet<string> | readonly string[]
  /** Whether a group not in `collapsed` starts collapsed (`groupConfig.defaultExpanded` for groups not seen yet) */
  defaultCollapsed?: (group: ITableGroup<T>) => boolean
  /** More rows may still load (infinite scroll): the groups they could join are `partial` */
  hasMore?: boolean
  /** The page, 1-based, when paginated; leave out for infinite scroll */
  page?: number
  /** The server's groups: their counts and aggregates replace the loaded ones */
  groups?: readonly ITableGroupResult[]
  /** Rows per line (card view chunks, restarted in every group). Default 1: one `row` line per row */
  perLine?: number
  /** Orders a leaf group's rows, by their index in `rows`. Default: their loaded order */
  compareRows?: (a: number, b: number) => number
}

type Node = {
  key: ITableGroupKey
  path: ITableGroupPathItem[]
  id: string
  indexes: number[]
  children: Map<string, Node>
}

/**
 * Whether more rows may still join a group (`grows`), and whether they may join any of its child groups
 * (`unordered`): the levels are not all in the sort, or the group is the empty one, whose rows a database sorts in
 * two runs (`''` first and `null` last ascending in Postgres)
 */
type Growth = { grows: boolean, unordered: boolean }

type Built<T> = { group: ITableGroup<T>, node: Node, children: Built<T>[], growth: Growth }

/**
 * A row's key under one grouping of a column (dates in `timeZone`); `''` and `NaN` are the empty group's `null`.
 * The one way keys are read: the lines, and the Group by menu's group counts
 */
export function tableGroupKeyReader<T = IItem>(
  column: ITableGroupColumn<T>,
  grouping: ITableGrouping<T>,
  options: { timeZone: string },
): (row: T) => ITableGroupKey {
  const kind = tableGroupValueKind(column)

  return row => tableNormalizeGroupKey(
    grouping.key(tableToGroupValue(tableColumnValue(row, column.field), kind, options.timeZone), row),
  )
}

function buildTree<T>(rows: readonly T[], levels: readonly ITableResolvedGroupLevel<T>[], options: { timeZone: string }) {
  const readers = levels.map(({ column, grouping }) => tableGroupKeyReader(column, grouping, options))
  const root: Node = { key: null, path: [], id: '', indexes: [], children: new Map() }

  rows.forEach((row, index) => {
    let node = root

    levels.forEach(({ def }, level) => {
      const key = readers[level]!(row)
      const mapKey = tableEncodeGroupKey(key)
      let child = node.children.get(mapKey)

      if (!child) {
        const path = [...node.path, { field: def.field, by: def.by, key }]

        child = { key, path, id: tableGroupId(path), indexes: [], children: new Map() }
        node.children.set(mapKey, child)
      }

      child.indexes.push(index)
      node = child
    })
  })

  return root
}

/** The ids of the groups that hold a row, outermost first */
function rowGroupIds(root: Node, index: number | undefined): Set<string> {
  const ids = new Set<string>()

  if (index === undefined) {
    return ids
  }

  let node: Node | undefined = root

  while (node) {
    node = [...node.children.values()].find(child => child.indexes.includes(index))

    if (node) {
      ids.add(node.id)
    }
  }

  return ids
}

function serverGroupsById<T>(results: readonly ITableGroupResult[] | undefined, levels: readonly ITableResolvedGroupLevel<T>[]) {
  const byId = new Map<string, ITableGroupResult>()

  for (const result of results ?? []) {
    if (!Array.isArray(result.path) || !result.path.length || result.path.length > levels.length) {
      continue
    }

    const path = result.path.map((key, level) => ({
      field: levels[level]!.def.field,
      by: levels[level]!.def.by,
      key: tableNormalizeGroupKey(key),
    }))

    byId.set(tableGroupId(path), result)
  }

  return byId
}

function levelComparator<T>(level: ITableResolvedGroupLevel<T>, locale: string | undefined) {
  const compareKeys = level.grouping.compare ?? tableCompareGroupKeys(locale)
  const sign = level.def.direction === 'desc' ? -1 : 1
  const { orderBy } = level.def

  return (a: ITableGroup<T>, b: ITableGroup<T>) => {
    // The empty group is last whatever the order
    if (a.key == null || b.key == null) {
      return (a.key == null ? 1 : 0) - (b.key == null ? 1 : 0)
    }

    if (orderBy === 'key') {
      return sign * compareKeys(a.key, b.key)
    }

    let primary: number

    if (orderBy === 'count') {
      primary = sign * (a.count - b.count)
    } else {
      const left = a.aggregates[orderBy.field]
      const right = b.aggregates[orderBy.field]

      // Groups without the value are last in both directions
      primary = left == null || right == null
        ? tableCompareAggregateValues(left, right)
        : sign * tableCompareAggregateValues(left, right)
    }

    return primary || compareKeys(a.key, b.key)
  }
}

/**
 * The body's lines for `rows` grouped by `levels`: each group row, then (unless collapsed) its child groups or its
 * rows. Groups are ordered per level by `orderBy` and `direction`, the empty group last, ties by key. Without levels
 * the lines are the rows.
 *
 * Counts: while `hasMore` (infinite scroll), a group is `partial` unless the server counted it; when every level is
 * in the query's sort, only the groups of the last loaded row and the empty groups can still grow. Paginated
 * (`page`), a group the server did not count is `onPage`; on page > 1, in sorted order, the groups of the first row
 * are `continued` when the server counts more rows than the page holds
 */
export function tableGroupLines<T = IItem>(
  rows: readonly T[],
  levels: readonly ITableGroupLevel[] | undefined,
  options: ITableGroupLinesOptions<T>,
): ITableGroupLines<T> {
  const resolved = tableResolveGroupLevels(levels, options.columns, options).levels
  const perLine = Math.max(1, Math.floor(options.perLine ?? 1))
  const lines: ITableGroupLine<T>[] = []
  const lineOfRow = new Int32Array(rows.length).fill(-1)
  const rowPosition = new Int32Array(rows.length).fill(-1)
  const siblings = new Map<string, { position: number, size: number }>()
  const groups: ITableGroup<T>[] = []
  let shown = 0

  const emitRows = (indexes: readonly number[]) => {
    for (let start = 0; start < indexes.length; start += perLine) {
      const chunk = indexes.slice(start, start + perLine)

      for (const index of chunk) {
        lineOfRow[index] = lines.length
        rowPosition[index] = shown++
      }

      lines.push(
        perLine === 1
          ? { kind: 'row', row: rows[chunk[0]!]!, first: chunk[0]! }
          : { kind: 'cards', rows: chunk.map(index => rows[index]!), first: chunk[0]!, indexes: chunk },
      )
    }
  }

  if (!resolved.length) {
    emitRows(rows.map((_, index) => index))

    return { lines, lineOfRow, rowPosition, siblings, groups, levels: [] }
  }

  const root = buildTree(rows, resolved, options)
  const server = serverGroupsById(options.groups, resolved)
  const { sorted } = tableGroupSortPlan(resolved)
  const paginated = options.page != null
  const lastIds = sorted ? rowGroupIds(root, rows.length - 1) : undefined
  const firstIds = sorted && (options.page ?? 1) > 1 ? rowGroupIds(root, 0) : new Set<string>()
  const comparators = resolved.map(level => levelComparator(level, options.locale))

  const build = (nodes: readonly Node[], depth: number, parent: Growth & { group?: ITableGroup<T> }): Built<T>[] => {
    const { def, column, grouping } = resolved[depth]!

    const built = nodes.map((node): Built<T> => {
      const growth: Growth = {
        grows: parent.grows && (parent.unordered || node.key == null || !!lastIds?.has(node.id)),
        unordered: parent.unordered || node.key == null,
      }

      if (options.compareRows && depth + 1 === resolved.length) {
        node.indexes.sort(options.compareRows)
      }

      const groupRows = node.indexes.map(index => rows[index]!)
      const result = server.get(node.id)
      const aggregates: Record<string, unknown> = {}

      for (const aggregated of options.columns) {
        if (aggregated.aggregate) {
          aggregates[aggregated.field] = tableComputeAggregate(groupRows, aggregated)
        }
      }

      for (const total of result?.aggregates ?? []) {
        aggregates[total.field] = total.value
      }

      const count = result?.count ?? groupRows.length

      const group: ITableGroup<T> = {
        id: node.id,
        level: depth + 1,
        levelDef: def,
        key: node.key,
        label: '',
        count,
        partial: growth.grows && !result,
        continued: !!result && firstIds.has(node.id) && count > groupRows.length,
        onPage: paginated && !result,
        rows: groupRows,
        aggregates,
        path: node.path,
        ...(parent.group ? { parentId: parent.group.id } : {}),
      }

      group.label = tableGroupLabel({ group, result, grouping, column, parent: parent.group, options })

      return { group, node, children: [], growth }
    })

    built.sort((a, b) => comparators[depth]!(a.group, b.group))
    built.forEach((item, index) => siblings.set(item.group.id, { position: index + 1, size: built.length }))

    if (depth + 1 < resolved.length) {
      for (const item of built) {
        item.children = build([...item.node.children.values()], depth + 1, { ...item.growth, group: item.group })
      }
    }

    return built
  }

  const collapsed = new Set(options.collapsed)

  const emit = (items: readonly Built<T>[]) => {
    for (const item of items) {
      lines.push({ kind: 'group', group: item.group })

      if (collapsed.has(item.group.id) || options.defaultCollapsed?.(item.group)) {
        continue
      }

      if (item.children.length) {
        emit(item.children)
      } else {
        emitRows(item.node.indexes)
      }
    }
  }

  const collect = (items: readonly Built<T>[]) => {
    for (const item of items) {
      groups.push(item.group)
      collect(item.children)
    }
  }

  const tree = build([...root.children.values()], 0, { grows: !paginated && !!options.hasMore, unordered: !sorted })

  emit(tree)
  collect(tree)

  return { lines, lineOfRow, rowPosition, siblings, groups, levels: resolved.map(level => level.def) }
}
