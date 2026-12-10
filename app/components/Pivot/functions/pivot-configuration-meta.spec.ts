import { describe, expect, it } from 'vitest'

import { PivotItem } from '../models/pivot-item.model'
import {
  getPivotConfigurationChangeCount,
  getPivotDataTypeCategory,
  getPresentPivotDataTypeFilters,
  splitPivotHighlight,
} from './pivot-configuration-meta'

const summary = {
  SUM: 'SUM' as SummaryEnum,
  AVERAGE: 'AVERAGE' as SummaryEnum,
}

describe('pivot configuration meta helpers', () => {
  it('buckets extended data types and lists only present filter categories', () => {
    expect(getPivotDataTypeCategory('string')).toBe('text')
    expect(getPivotDataTypeCategory('currency')).toBe('currency')
    expect(getPivotDataTypeCategory('percent')).toBe('number')
    expect(getPivotDataTypeCategory('datetime')).toBe('date')
    expect(getPivotDataTypeCategory('bool')).toBe('boolean')

    const items = [
      new PivotItem({ field: 'region', dataType: 'string' }),
      new PivotItem({ field: 'city', dataType: 'stringSimple' }),
      new PivotItem({ field: 'revenue', dataType: 'currency' }),
      new PivotItem({ field: 'orderDate', dataType: 'date' }),
    ]

    const filters = getPresentPivotDataTypeFilters(items)

    expect(filters.map(filter => [filter.category, filter.count])).toEqual([
      ['text', 2],
      ['currency', 1],
      ['date', 1],
    ])
  })

  it('splits search highlight segments case-insensitively without HTML injection', () => {
    expect(splitPivotHighlight('Order Date', 'date')).toEqual([
      { text: 'Order ', matched: false },
      { text: 'Date', matched: true },
    ])

    expect(splitPivotHighlight('<Revenue>', 'rev')).toEqual([
      { text: '<', matched: false },
      { text: 'Rev', matched: true },
      { text: 'enue>', matched: false },
    ])
  })

  it('counts layout additions, removals, reorder, summary changes, and effective valuesOnRows', () => {
    const applied = [
      new PivotItem({ field: 'region', dataType: 'string', usage: { row: { index: 0 } } }),
      new PivotItem({ field: 'category', dataType: 'string', usage: { row: { index: 1 } } }),
      new PivotItem({
        field: 'revenue',
        dataType: 'currency',
        usage: {
          value: [
            { id: 'revenue#1', index: 0, summaryType: summary.SUM },
            { id: 'revenue#2', index: 1, summaryType: summary.AVERAGE },
          ],
        },
      }),
    ]

    const draft = [
      new PivotItem({ field: 'region', dataType: 'string', usage: { row: { index: 1 } } }),
      new PivotItem({ field: 'category', dataType: 'string', usage: { row: { index: 0 } } }),
      new PivotItem({
        field: 'revenue',
        dataType: 'currency',
        usage: {
          value: [
            { id: 'revenue#1', index: 0, summaryType: summary.AVERAGE },
            { id: 'revenue#2', index: 1, summaryType: summary.AVERAGE },
          ],
        },
      }),
    ]

    expect(getPivotConfigurationChangeCount({
      appliedItems: applied,
      draftItems: applied,
      appliedValuesOnRows: false,
      draftValuesOnRows: false,
    })).toBe(0)

    // 1 row reorder + 1 summary change + 1 effective valuesOnRows toggle = 3
    expect(getPivotConfigurationChangeCount({
      appliedItems: applied,
      draftItems: draft,
      appliedValuesOnRows: false,
      draftValuesOnRows: true,
    })).toBe(3)
  })
})
