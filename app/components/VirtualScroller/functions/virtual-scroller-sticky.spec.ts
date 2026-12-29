import { describe, expect, it } from 'vitest'
import {
  getActiveStickyIndex,
  getStickyParents,
  getStickyRows,
  normalizeStickyIndices,
} from './virtual-scroller-sticky'

describe('normalizeStickyIndices', () => {
  it('sorts, deduplicates, and drops invalid indices', () => {
    expect(normalizeStickyIndices([12, 0, 5, 5, -1, 2.5, Number.NaN])).toEqual([0, 5, 12])
  })

  it('handles a missing list', () => {
    expect(normalizeStickyIndices(undefined)).toEqual([])
  })
})

describe('getActiveStickyIndex', () => {
  const sticky = [0, 5, 12]

  it('picks the last sticky row at or above the first rendered row', () => {
    expect(getActiveStickyIndex(sticky, 4)).toBe(0)
    expect(getActiveStickyIndex(sticky, 7)).toBe(5)
    expect(getActiveStickyIndex(sticky, 12)).toBe(12)
    expect(getActiveStickyIndex(sticky, 1_000)).toBe(12)
  })

  it('has no active row before the first sticky row', () => {
    expect(getActiveStickyIndex([3, 8], 2)).toBeUndefined()
    expect(getActiveStickyIndex([], 10)).toBeUndefined()
    expect(getActiveStickyIndex(sticky, undefined)).toBeUndefined()
  })

  it('finds the boundaries of a long list', () => {
    const long = Array.from({ length: 10_000 }, (_, index) => index * 3)

    expect(getActiveStickyIndex(long, 0)).toBe(0)
    expect(getActiveStickyIndex(long, 29_998)).toBe(29_997)
    expect(getActiveStickyIndex(long, 29_999)).toBe(29_997)
    expect(getActiveStickyIndex(long, 50_000)).toBe(29_997)
    expect(getActiveStickyIndex(long, 14_999)).toBe(14_997)
  })
})

describe('getStickyRows', () => {
  // Rows of 10px: 0 = 2025, 1 = Nov, 2-3 rows, 4 = Dec, 5-6 rows, 7 = 2026, 8 = Jan, 9-12 rows
  const levels = new Map([[0, 1], [1, 2], [4, 2], [7, 1], [8, 2]])
  const stickyIndices = [...levels.keys()]
  const parents = getStickyParents(stickyIndices, index => levels.get(index)!)
  const items = Array.from({ length: 13 }, (_, index) => ({ index, key: `${index}`, start: index * 10, size: 10 }))
  const pinnedAt = (offset: number, options = {}) => {
    return getStickyRows({ stickyIndices, parents, items, offset, getSize: () => 10, ...options })
  }
  const indexesAt = (offset: number) => pinnedAt(offset).map(row => row.index)

  it('pins the parents of the lines at the top above their own header', () => {
    expect(pinnedAt(0)).toEqual([
      { index: 0, top: 0, size: 10, isStuck: false },
      { index: 1, top: 10, size: 10, isStuck: false },
    ])
    expect(pinnedAt(15)).toEqual([
      { index: 0, top: 0, size: 10, isStuck: true },
      { index: 1, top: 10, size: 10, isStuck: true },
    ])
  })

  it('switches a nested header once the next one reaches its slot', () => {
    expect(indexesAt(29)).toEqual([0, 1])
    expect(indexesAt(30)).toEqual([0, 4])
  })

  it('drops the nested header when the next parent reaches its slot, then switches the parent', () => {
    expect(indexesAt(59)).toEqual([0, 4])
    expect(indexesAt(60)).toEqual([0])
    expect(indexesAt(69)).toEqual([0])
    expect(indexesAt(70)).toEqual([7, 8])
  })

  it('places a header below a parent that is no longer rendered', () => {
    expect(pinnedAt(45, { items: items.slice(4), getSize: () => 14 })).toEqual([
      { index: 0, top: 0, size: 14, isStuck: true },
      { index: 4, top: 14, size: 10, isStuck: true },
    ])
  })

  it('pins one row at a time without levels', () => {
    expect(pinnedAt(35, { parents: getStickyParents(stickyIndices) }).map(row => row.index)).toEqual([1])
  })
})
