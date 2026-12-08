import { describe, expect, it } from 'vitest'
import { ComparatorEnum } from '$comparatorEnum'

import { pivotItemToTableColumn } from './pivot-filter-usage'
import { PivotItem } from '../models/pivot-item.model'

/**
 * `comparator`, `comparators` and `getDistinctData` are checked in the browser (vapor-pivot-filters, `?bridge=true`).
 * No Pivot filter view reads `format` yet, so its forwarding is only visible here.
 */

describe('pivot table callback bridge', () => {
  it('forwards format from PivotItem to TableColumn and its filters', () => {
    const format = (_row: IItem, value?: any) => `formatted:${value}`

    const item = new PivotItem({
      field: 'region',
      dataType: 'string',
      format,
      usage: {
        filter: [{ index: 0, comparator: ComparatorEnum.EQUAL, filterValue: 'a' }],
      },
    })

    const column = pivotItemToTableColumn(item)

    expect(column.format).toBe(format)
    expect(column.filters[0]?.format).toBe(format)
  })
})
