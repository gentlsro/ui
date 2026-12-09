import { describe, expect, it } from 'vitest'

import { tableDetailId, tableDetailLineOffsets, tableExpandAllKeys, tableNextExpandedKeys } from './table-detail-model'

describe('table detail model', () => {
  it('opens and closes keys, comparing them as strings', () => {
    const keys = [1, 2]

    expect(tableNextExpandedKeys(keys, 3, { open: true, multi: true })).toEqual([1, 2, 3])
    expect(tableNextExpandedKeys(keys, '2', { open: true, multi: true })).toBe(keys)
    expect(tableNextExpandedKeys(keys, '1', { open: false, multi: true })).toEqual([2])
    expect(tableNextExpandedKeys(keys, 9, { open: false, multi: true })).toBe(keys)
  })

  it('keeps one open key without multi', () => {
    expect(tableNextExpandedKeys([1, 2], 3, { open: true, multi: false })).toEqual([3])

    const single = [3]

    expect(tableNextExpandedKeys(single, 3, { open: true, multi: false })).toBe(single)
  })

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

  it('counts the open rows before each row', () => {
    const rows = ['a', 'b', 'c']

    expect(tableDetailLineOffsets(rows, () => false)).toBeUndefined()
    expect([...tableDetailLineOffsets(rows, row => row !== 'b')!]).toEqual([0, 1, 1, 2])
  })

  it('makes a valid id from any key', () => {
    expect(tableDetailId('t1', 'a b/c')).toBe('t1-detail-a%20b%2Fc')
  })
})
