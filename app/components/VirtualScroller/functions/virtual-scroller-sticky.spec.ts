import { describe, expect, it } from 'vitest'
import {
  getActiveStickyIndex,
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
