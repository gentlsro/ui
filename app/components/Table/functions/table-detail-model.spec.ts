import { describe, expect, it } from 'vitest'

import { tableExpandAllKeys } from './table-detail-model'

describe('table detail model', () => {
  it('opens the first expandable rows up to the limit', () => {
    const rows = [1, 2, 3, 4, 5].map(id => ({ id }))
    const plan = tableExpandAllKeys(rows, {
      keyOf: row => row.id,
      expandable: row => row.id !== 2,
      open: new Set(['1']),
      limit: 3,
    })

    expect(plan.rows.map(row => row.id)).toEqual([3, 4])
    expect(plan.capped).toBe(true)
    expect(tableExpandAllKeys(rows, { keyOf: row => row.id, expandable: () => true, open: new Set(), limit: 50 }).capped)
      .toBe(false)
  })
})
