/**
 * Sticky rows (e.g. group headers): the last sticky row at or above the first rendered row stays rendered and
 * pinned to the top while its rows scroll by.
 */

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
