// Server mode's lines (as gentl-solid's `table-group-server-model.ts`): the groups `loadGroups` returned and the rows each group at
// the last level loaded, as the same `ITableGroupLines` the local grouping gives, so the body, the keyboard, the ARIA
// indexes, the detail panels and the selection read one shape. Pure: no Solid, no DOM.
// Types
import type { ITableGroup, ITableGroupLevel, ITableGroupPathItem, ITableGroupResult } from '../types/table-group.type'
import type { ITableGroupLine, ITableGroupLines, ITableGroupLinesOptions } from './table-group-model'

// Functions
import { tableGroupId, tableNormalizeGroupKey } from './table-group-key'
import { tableGroupLabel, tableResolveGroupLevels } from './table-group-levels'

/** What server mode has loaded, by group id (`tableGroupId`). */
export type ITableServerGroupTree<T = IItem> = {
  /** Level 1, in the server's order. */
  roots: readonly ITableGroupResult[]
  /** The child groups of the open groups above the last level, once loaded. */
  children: ReadonlyMap<string, readonly ITableGroupResult[]>
  /** The rows of groups at the last level, once loaded (every slice "Load more" added). */
  rows: ReadonlyMap<string, readonly T[]>
  /** Groups at the last level that may hold more rows than loaded. */
  hasMore: ReadonlySet<string>
  /** Groups whose last load failed. */
  failed: ReadonlySet<string>
  /** Groups with a load in flight that the user asked for (Retry, Load more). */
  pending: ReadonlySet<string>
}

/** A server result's path as group path items; `undefined` when it cannot sit under `parent` at `depth`. */
function resultPath(
  result: ITableGroupResult,
  levels: readonly Required<ITableGroupLevel>[],
  options: { depth: number, parent: readonly ITableGroupPathItem[] },
): ITableGroupPathItem[] | undefined {
  if (!Array.isArray(result.path)) {
    return undefined
  }
  // A child may name only its own key: it sits under the group that was asked.
  const keys
    = result.path.length === 1 && options.depth > 0
      ? [...options.parent.map(item => item.key), result.path[0]]
      : result.path
  if (keys.length !== options.depth + 1) {
    return undefined
  }
  const path = keys.map((key, level) => ({
    field: levels[level]!.field,
    by: levels[level]!.by,
    key: tableNormalizeGroupKey(key),
  }))

  // A child of another group is not this group's.
  return options.parent.every((item, level) => tableGroupId([item]) === tableGroupId([path[level]!])) ? path : undefined
}

/** The loaded rows in line order (every loaded group at the last level, collapsed ones included), and where each starts. */
export function tableServerGroupRows<T = IItem>(
  tree: ITableServerGroupTree<T>,
  levels: readonly Required<ITableGroupLevel>[],
): { rows: T[], offsets: Map<string, number> } {
  const rows: T[] = []
  const offsets = new Map<string, number>()
  const seen = new Set<string>()
  const walk = (results: readonly ITableGroupResult[], depth: number, parent: readonly ITableGroupPathItem[]) => {
    for (const result of results) {
      const path = resultPath(result, levels, { depth, parent })
      const id = path && tableGroupId(path)
      if (!path || !id || seen.has(id)) {
        continue
      }
      seen.add(id)
      if (depth + 1 < levels.length) {
        walk(tree.children.get(id) ?? [], depth + 1, path)
        continue
      }
      const loaded = tree.rows.get(id)
      if (loaded?.length) {
        offsets.set(id, rows.length)
        rows.push(...loaded)
      }
    }
  }
  if (levels.length) {
    walk(tree.roots, 0, [])
  }

  return { rows, offsets }
}

type Built<T = IItem> = { group: ITableGroup<T>, children: Built<T>[], indexes: number[] }

/**
 * The body's lines in server mode: each group in the server's order, then (when open) its child groups or its loaded
 * rows, and a `more` line where its children or rows are still loading, failed, or (`hasMore`) not all loaded. Counts
 * and aggregates are the server's (a column's `aggregate` is not computed over a slice); nothing is `partial`.
 * `rows` is `tableServerGroupRows(tree, levels)`.
 */
export function tableServerGroupLines<T = IItem>(
  loaded: { rows: readonly T[], offsets: ReadonlyMap<string, number> },
  tree: ITableServerGroupTree<T>,
  options: ITableGroupLinesOptions<T> & { levels: readonly Required<ITableGroupLevel>[] },
): ITableGroupLines<T> {
  const resolved = tableResolveGroupLevels(options.levels, options.columns, options).levels
  const levels = resolved.map(level => level.def)
  const perLine = Math.max(1, Math.floor(options.perLine ?? 1))
  const { rows } = loaded
  const lines: ITableGroupLine<T>[] = []
  const lineOfRow = new Int32Array(rows.length).fill(-1)
  const rowPosition = new Int32Array(rows.length).fill(-1)
  const siblings = new Map<string, { position: number, size: number }>()
  const groups: ITableGroup<T>[] = []
  const collapsed = new Set(options.collapsed)
  let shown = 0

  // Levels the columns no longer resolve (a column gone): no tree to show.
  if (resolved.length !== options.levels.length) {
    return { lines, lineOfRow, rowPosition, siblings, groups, levels }
  }

  const build = (results: readonly ITableGroupResult[], depth: number, parent: ITableGroup<T> | undefined) => {
    const { def, column, grouping } = resolved[depth]!
    const built: Built<T>[] = []
    const seen = new Set<string>()
    for (const result of results) {
      const path = resultPath(result, levels, { depth, parent: parent?.path ?? [] })
      const id = path && tableGroupId(path)
      if (!path || !id || seen.has(id)) {
        continue
      }
      seen.add(id)
      const leaf = depth + 1 === levels.length
      const aggregates: Record<string, unknown> = {}
      for (const total of result.aggregates ?? []) {
        aggregates[total.field] = total.value
      }
      const group: ITableGroup<T> = {
        id,
        level: depth + 1,
        levelDef: def,
        key: path[depth]!.key,
        label: '',
        count: 0,
        partial: false,
        continued: false,
        onPage: false,
        rows: [],
        aggregates,
        path,
        ...(parent ? { parentId: parent.id } : {}),
      }
      const children = leaf ? [] : build(tree.children.get(id) ?? [], depth + 1, group)
      const start = loaded.offsets.get(id)
      const slice = leaf ? (tree.rows.get(id) ?? []) : []
      const indexes
        = leaf && start != null ? slice.map((_, offset) => start + offset) : children.flatMap(child => child.indexes)
      group.rows = indexes.map(index => rows[index]!)
      group.count = typeof result.count === 'number' ? result.count : indexes.length
      group.label = tableGroupLabel<T>({ group, result, grouping, column, parent, options })
      built.push({ group, children, indexes })
    }
    built.forEach((item, index) => siblings.set(item.group.id, { position: index + 1, size: built.length }))

    return built
  }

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
  const more = (group: ITableGroup<T>, status: 'loading' | 'error' | 'more', left?: number) =>
    lines.push({ kind: 'more', group, status, ...(left == null ? {} : { left }) })
  const statusOf = (id: string, fallback: 'loading' | 'more') => {
    if (tree.pending.has(id)) {
      return 'loading'
    }

    return tree.failed.has(id) ? 'error' : fallback
  }
  const emit = (items: readonly Built<T>[]) => {
    for (const item of items) {
      const { group } = item
      lines.push({ kind: 'group', group })
      if (collapsed.has(group.id) || options.defaultCollapsed?.(group)) {
        continue
      }
      if (group.level < levels.length) {
        // Loaded children stay shown while they reload, or after a reload failed (Retry under them).
        if (tree.children.has(group.id)) {
          emit(item.children)
        }
        if (!tree.children.has(group.id) || tree.failed.has(group.id) || tree.pending.has(group.id)) {
          more(group, statusOf(group.id, 'loading'))
        }
        continue
      }
      emitRows(item.indexes)
      if (!tree.rows.has(group.id)) {
        more(group, statusOf(group.id, 'loading'))
      } else if (tree.hasMore.has(group.id) || tree.failed.has(group.id) || tree.pending.has(group.id)) {
        more(group, statusOf(group.id, 'more'), Math.max(0, group.count - item.indexes.length) || undefined)
      }
    }
  }
  const collect = (items: readonly Built<T>[]) => {
    for (const item of items) {
      groups.push(item.group)
      collect(item.children)
    }
  }

  const top = levels.length ? build(tree.roots, 0, undefined) : []
  emit(top)
  collect(top)

  return { lines, lineOfRow, rowPosition, siblings, groups, levels }
}
