// Types
import type {
  ITableGroup,
  ITableGroupLevel,
  ITableGroupPathItem,
  ITableGroupResult,
} from '../types/table-group.type'
import type { ITableServerGroupTree } from '../functions/table-group-server-model'

// Functions
import { tableServerGroupRows } from '../functions/table-group-server-model'

// Server mode's loads (as gentl-solid's `table-group-server.ts`): level 1 from `loadGroups` with `path: []`, the child
// groups of each open group the same way, and the rows of each open group at the last level through `loadData` in
// slices of `groupPageSize`. What a query loaded is kept per query: a collapsed group keeps it until the query changes;
// a refetch of the same query keeps it on screen while the open groups load again.

/** Default `groupConfig.groupPageSize` */
export const TABLE_GROUP_PAGE_SIZE = 100

/** Loads in flight at once: Expand all does not send them all together */
const MAX_PARALLEL = 4

type Entry<T> = {
  key: string
  version: number
  children?: ITableGroupResult[]
  rows?: T[]
  hasMore?: boolean
  error?: unknown
  /** What failed: a reload (`load`) or the next slice (`more`); Retry asks it again */
  failed?: 'load' | 'more'
  /** The answer `version` it failed under: a later answer (a refetch) loads it again */
  failedAt?: number
}

type Flight = { abort: AbortController, key: string, version: number }

/** Level 1 as `loadGroups` answered it */
type Answer = {
  /** The query it answers (`queryParams` as text) */
  key: string
  /** Counts the answers: a refetch of the same query reloads what is open */
  version: number
  levels: Required<ITableGroupLevel>[]
  roots: ITableGroupResult[]
}

export type ITableServerGroupTarget = Pick<ITableGroup, 'id' | 'path' | 'level' | 'count'>

export function useTableServerGroups<T = IItem>(options: {
  /** `loadGroups` under `path` */
  loadGroups: (path: ITableGroupPathItem[], signal: AbortSignal) => Promise<ITableGroupResult[]>
  /** `loadData` for one group at the last level */
  loadRows: (
    path: ITableGroupPathItem[],
    page: { skip: number, take: number, signal: AbortSignal },
  ) => Promise<{ rows: T[], count?: number }>
  pageSize: () => number
  keyOf: (row: T) => unknown
  onError: (error: unknown) => void
}) {
  const answer = shallowRef<Answer>()
  const entries = shallowRef<ReadonlyMap<string, Entry<T>>>(new Map())
  const pending = shallowRef<ReadonlySet<string>>(new Set())
  const isLoadingRoots = ref(false)
  const flights = new Map<string, Flight>()
  let rootsFlight: AbortController | undefined
  let version = 0

  const pageSize = () => Math.max(1, Math.floor(options.pageSize()))

  function abortAll() {
    for (const flight of flights.values()) {
      flight.abort.abort()
    }

    flights.clear()
    pending.value = new Set()
  }

  /** Level 1 for the query `key` and its `levels`: a new query drops what the old one loaded once it is answered */
  async function loadRoots(key: string, levels: Required<ITableGroupLevel>[]) {
    rootsFlight?.abort()
    abortAll()

    const abort = new AbortController()

    rootsFlight = abort
    isLoadingRoots.value = true

    try {
      const roots = await options.loadGroups([], abort.signal)

      if (abort.signal.aborted) {
        return
      }

      if (entries.value.size && [...entries.value.values()].some(entry => entry.key !== key)) {
        entries.value = new Map([...entries.value].filter(([, entry]) => entry.key === key))
      }

      answer.value = { key, version: ++version, levels, roots: [...(roots ?? [])] }
    } catch (error) {
      if (!abort.signal.aborted) {
        options.onError(error)
      }
    } finally {
      if (rootsFlight === abort) {
        rootsFlight = undefined
        isLoadingRoots.value = false
      }
    }
  }

  /** Drops everything (the Table is no longer grouped on the server) */
  function reset() {
    rootsFlight?.abort()
    rootsFlight = undefined
    isLoadingRoots.value = false
    abortAll()
    answer.value = undefined
    entries.value = new Map()
  }

  const tree = computed(() => {
    const current = answer.value

    if (!current) {
      return undefined
    }

    const children = new Map<string, ITableGroupResult[]>()
    const rows = new Map<string, T[]>()
    const hasMore = new Set<string>()
    const failed = new Set<string>()

    for (const [id, entry] of entries.value) {
      if (entry.key !== current.key) {
        continue
      }

      if (entry.children) {
        children.set(id, entry.children)
      }

      if (entry.rows) {
        rows.set(id, entry.rows)
      }

      if (entry.hasMore) {
        hasMore.add(id)
      }

      if (entry.error != null) {
        failed.add(id)
      }
    }

    const value: ITableServerGroupTree<T> = {
      roots: current.roots,
      children,
      rows,
      hasMore,
      failed,
      pending: pending.value,
    }

    return { tree: value, loaded: tableServerGroupRows(value, current.levels), levels: current.levels }
  })

  function write(id: string, entry: Entry<T>) {
    const next = new Map(entries.value)

    next.set(id, entry)
    entries.value = next
  }

  function settle(id: string, flight: Flight) {
    if (flights.get(id) !== flight) {
      return false
    }

    flights.delete(id)

    if (pending.value.has(id)) {
      const next = new Set(pending.value)

      next.delete(id)
      pending.value = next
    }

    return true
  }

  function needsLoad(id: string, current: Answer) {
    const entry = entries.value.get(id)

    if (entry?.key !== current.key) {
      return true
    }

    // A failed one waits for Retry, or for the next answer (a refetch)
    return entry.error == null ? entry.version !== current.version : entry.failedAt !== current.version
  }

  /** Loads a group's children or (`more`) its next rows; a reload asks for every row it shows */
  function start(target: ITableServerGroupTarget, mode: 'load' | 'more') {
    const current = answer.value

    // While a new level 1 loads, the old groups' loads would ask the new query under the old answer
    if (!current || rootsFlight || flights.has(target.id)) {
      return false
    }

    const flight: Flight = { abort: new AbortController(), key: current.key, version: current.version }

    flights.set(target.id, flight)

    const previous = entries.value.get(target.id)
    const kept = previous?.key === current.key ? previous : undefined

    const fail = (error: unknown) => {
      if (flight.abort.signal.aborted || !settle(target.id, flight)) {
        return
      }

      write(target.id, {
        ...kept,
        key: flight.key,
        version: kept?.version ?? -1,
        error,
        failed: mode,
        failedAt: flight.version,
      })
      options.onError(error)
    }

    // Through a promise: a call that throws at once (a grouping without `toFilter`) fails the group as a rejection does
    if (target.level < current.levels.length) {
      Promise.resolve()
        .then(() => options.loadGroups(target.path, flight.abort.signal))
        .then(children => {
          if (settle(target.id, flight)) {
            write(target.id, { key: flight.key, version: flight.version, children: [...(children ?? [])] })
            ensureNext()
          }
        }, fail)

      return true
    }

    const size = pageSize()
    const shown = kept?.rows ?? []
    const skip = mode === 'more' ? shown.length : 0
    const take = mode === 'more' ? size : Math.max(size, shown.length)

    Promise.resolve()
      .then(() => options.loadRows(target.path, { skip, take, signal: flight.abort.signal }))
      .then(result => {
        if (!settle(target.id, flight)) {
          return
        }

        const page = result.rows ?? []
        const rows = mode === 'more' ? [...shown, ...page] : page
        const total = result.count ?? target.count

        write(target.id, {
          key: flight.key,
          version: flight.version,
          rows,
          hasMore: page.length >= take && rows.length < total,
        })
        ensureNext()
      }, fail)

    return true
  }

  // The open groups the last `ensure` saw: a finished load starts the next one
  let lastOpen: readonly ITableServerGroupTarget[] = []

  /** Starts the loads the open groups need, a few at a time */
  function ensure(open: readonly ITableServerGroupTarget[]) {
    lastOpen = open

    const current = answer.value

    if (!current) {
      return
    }

    for (const target of open) {
      if (flights.size >= MAX_PARALLEL) {
        return
      }

      if (needsLoad(target.id, current)) {
        start(target, 'load')
      }
    }
  }

  function ensureNext() {
    ensure(lastOpen)
  }

  function markPending(id: string) {
    pending.value = new Set(pending.value).add(id)
  }

  return {
    answer,
    tree,
    isLoadingRoots,
    loadRoots,
    reset,
    ensure,
    /** "Load more": the next slice of a group at the last level */
    loadMore(target: ITableServerGroupTarget) {
      if (start(target, 'more')) {
        markPending(target.id)
      }
    },
    /** Retry after a failed load: loads again what failed */
    retry(target: ITableServerGroupTarget) {
      if (start(target, entries.value.get(target.id)?.failed ?? 'load')) {
        markPending(target.id)
      }
    },
    /** A row changed in place (an edit): the loaded slices take it */
    updateRow(key: unknown, patch: Partial<T>) {
      let changed = false
      const next = new Map<string, Entry<T>>()

      for (const [id, entry] of entries.value) {
        next.set(id, entry.rows
          ? {
              ...entry,
              rows: entry.rows.map(row => {
                if (String(options.keyOf(row)) !== String(key)) {
                  return row
                }

                changed = true

                return { ...row, ...patch }
              }),
            }
          : entry)
      }

      if (changed) {
        entries.value = next
      }
    },
  }
}

export type ITableServerGroups<T = IItem> = ReturnType<typeof useTableServerGroups<T>>
