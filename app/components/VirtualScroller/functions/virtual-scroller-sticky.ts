import type { VirtualItem } from './use-virtual-list'

/**
 * Sticky rows (e.g. group headers): the last sticky row at or above the first visible row stays rendered and
 * pinned to the top while its rows scroll by. With levels (nested groups), its parents stay pinned above it.
 */

/** A pinned row: `top` is its place below the rows pinned above it, `isStuck` that its own position scrolled away */
export type IStickyRow = { index: number, top: number, size: number, isStuck: boolean }

/** Sorted, unique, non-negative integer indices (the lookups below binary-search them) */
export function normalizeStickyIndices(indices?: number[]) {
  const valid = (indices ?? []).filter(index => Number.isInteger(index) && index >= 0)

  return [...new Set(valid)].sort((a, b) => a - b)
}

/** The last sticky index `<= startIndex`, found by binary search on normalized indices */
export function getActiveStickyIndex(stickyIndices: number[], startIndex?: number) {
  if (startIndex === undefined || !stickyIndices.length) {
    return
  }

  let low = 0
  let high = stickyIndices.length - 1
  let active: number | undefined

  while (low <= high) {
    const middle = (low + high) >> 1
    const index = stickyIndices[middle]!

    if (index <= startIndex) {
      active = index
      low = middle + 1
    } else {
      high = middle - 1
    }
  }

  return active
}

/** Each sticky row's parent: the closest one before it with a lower level. Without levels no row has a parent */
export function getStickyParents(stickyIndices: number[], getLevel?: (index: number) => number) {
  const parents = new Map<number, number>()

  if (!getLevel) {
    return parents
  }

  const open: { index: number, level: number }[] = []

  for (const index of stickyIndices) {
    const level = getLevel(index)

    while (open.length && open.at(-1)!.level >= level) {
      open.pop()
    }

    if (open.length) {
      parents.set(index, open.at(-1)!.index)
    }

    open.push({ index, level })
  }

  return parents
}

/**
 * The rows pinned at `offset`, outermost first. Each slot belongs to the row that scrolls by right there, below the
 * rows pinned above it: a nested header takes its slot when it reaches it, and leaves it when the next parent does
 */
export function getStickyRows(options: {
  stickyIndices: number[]
  parents: ReadonlyMap<number, number>
  /** The rendered rows, in order, with their own positions */
  items: readonly VirtualItem[]
  offset: number
  /** The size of a pinned row that is not in `items` */
  getSize: (index: number) => number
}) {
  const { stickyIndices, parents, items, offset, getSize } = options
  const pinned: IStickyRow[] = []
  let top = 0

  while (items.length) {
    const position = offset + top
    const atSlot = items.findLast(item => item.start <= position) ?? items[0]!
    const chain: number[] = []
    let index = getActiveStickyIndex(stickyIndices, atSlot.index)

    while (index !== undefined) {
      chain.unshift(index)
      index = parents.get(index)
    }

    const next = chain[pinned.length]

    if (next === undefined || pinned.some((row, slot) => row.index !== chain[slot])) {
      break
    }

    const size = items.find(item => item.index === next)?.size ?? getSize(next)
    pinned.push({ index: next, top, size, isStuck: next < atSlot.index })
    top += size
  }

  return pinned
}

/** The scroller's pinned rows as state: the same array until a pinned row changes, so scrolling re-renders no row */
export function useStickyRows(options: {
  indices: () => number[] | undefined
  getLevel: () => ((index: number) => number) | undefined
  items: () => readonly VirtualItem[]
  offset: () => number
  rowHeight: () => number
}) {
  const stickyIndices = computed(() => normalizeStickyIndices(options.indices()))
  const stickyIndexSet = computed(() => new Set(stickyIndices.value))
  const parents = computed(() => getStickyParents(stickyIndices.value, options.getLevel()))

  const pinnedRows = computed<IStickyRow[]>((previous = []) => {
    const rows = stickyIndices.value.length
      ? getStickyRows({
          stickyIndices: stickyIndices.value,
          parents: parents.value,
          items: options.items(),
          offset: options.offset(),
          getSize: index => previous.find(row => row.index === index)?.size ?? options.rowHeight(),
        })
      : []

    return isEqual(rows, previous) ? previous : rows
  })

  const pinnedByIndex = computed(() => new Map(pinnedRows.value.map(row => [row.index, row])))

  /** The rendered rows with the pinned ones that scrolled out of them (they stick, so their `start` does not matter) */
  function withPinned(items: VirtualItem[], key: (index: number) => string): VirtualItem[] {
    const first = items[0]

    if (!first) {
      return items
    }

    const missing = pinnedRows.value.filter(row => row.index < first.index)

    return missing.length
      ? [...missing.map(row => ({ index: row.index, key: key(row.index), start: 0, size: row.size })), ...items]
      : items
  }

  return { stickyIndexSet, pinnedByIndex, withPinned }
}
