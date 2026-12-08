import { describe, expect, it, vi } from 'vitest'
import { shouldFetchPivotData } from './pivot-should-fetch-data'

describe('pivot source loading', () => {
  it('never overwrites a supplied static data prop', () => {
    const payload = {
      data: [],
      loadData: { fnc: vi.fn(), immediate: true },
    }

    expect(shouldFetchPivotData(payload, 'setup')).toBe(false)
    expect(shouldFetchPivotData(payload, 'mounted')).toBe(false)
  })
})
