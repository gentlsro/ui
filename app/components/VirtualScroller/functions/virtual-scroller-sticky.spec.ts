import { describe, expect, it } from 'vitest'
import {
  getActiveStickyIndex,
} from './virtual-scroller-sticky'

describe('getActiveStickyIndex', () => {
  it('finds the boundaries of a long list', () => {
    const long = Array.from({ length: 10_000 }, (_, index) => index * 3)

    expect(getActiveStickyIndex(long, 0)).toBe(0)
    expect(getActiveStickyIndex(long, 29_998)).toBe(29_997)
    expect(getActiveStickyIndex(long, 29_999)).toBe(29_997)
    expect(getActiveStickyIndex(long, 50_000)).toBe(29_997)
    expect(getActiveStickyIndex(long, 14_999)).toBe(14_997)
  })
})
