import { describe, expect, it } from 'vitest'

import { tableRowRange } from './table-row-range'

const rows = [1, 2, 3, 4, 5].map(id => ({ id }))

describe('table row range', () => {
  it('covers the rows between two keys either way round', () => {
    expect(tableRowRange(rows, { key: 'id', from: '2', to: '4' })).toEqual([{ id: 2 }, { id: 3 }, { id: 4 }])
    expect(tableRowRange(rows, { key: 'id', from: '4', to: '2' })).toEqual([{ id: 2 }, { id: 3 }, { id: 4 }])
    expect(tableRowRange(rows, { key: 'id', from: '3', to: '3' })).toEqual([{ id: 3 }])
  })

  it('has no range when a row is gone', () => {
    expect(tableRowRange(rows, { key: 'id', from: '2', to: '9' })).toBeUndefined()
  })
})
