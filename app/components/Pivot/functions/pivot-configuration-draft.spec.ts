import { describe, expect, it } from 'vitest'
import * as draft from './pivot-configuration-draft'

import { PivotItem } from '../models/pivot-item.model'

describe('pivot configuration draft behavior', () => {
  it('preserves all filter conditions while reordering unique filter fields', () => {
    const first = new PivotItem({
      field: 'region',
      usage: {
        filter: [
          { index: 1, comparator: 'eq' as never, filterValue: 'EU' },
          { index: 2, comparator: 'eq' as never, filterValue: 'US' },
        ],
      },
    })
    const second = new PivotItem({
      field: 'status',
      usage: {
        filter: [{ index: 0, comparator: 'eq' as never, filterValue: 'active' }],
      },
    })
    const items = [first, second]

    draft.setPivotConfigurationRoleOrder(items, 'filter', [first, second])

    expect(first.usage.filter?.map(filter => filter.filterValue)).toEqual(['EU', 'US'])
    expect(first.usage.filter?.map(filter => filter.index)).toEqual([0, 1])
    expect(second.usage.filter?.[0]?.index).toBe(2)
  })
})
