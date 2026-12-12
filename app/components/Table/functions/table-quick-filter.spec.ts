import { describe, expect, it } from 'vitest'
import { ComparatorEnum } from '$comparatorEnum'
import { FilterItem } from '#layers/utilities/app/models/filter-item.model'
import { getFilterRowValue, handleFilterData } from '#layers/utilities/app/functions/filter-data'
import { tableLocalRange, tableRangePreview } from './table-range'
import { getStateColumnData } from './get-state-column-data'
import { tableMergeColumns } from './table-merge-columns'
import { tableTransformColumns } from './table-transform-columns'
import { TableColumn } from '../models/table-column.model'
import {
  lowerBound,
  quickDate,
  quickEditor,
  quickNumberLabel,
  quickPeriod,
  setQuickFilters,
  upperBound,
} from './table-quick-filter'

describe('quick filters', () => {
  it('includes the last calendar day across a clock change, with no midnight from the next day', () => {
    const column = new TableColumn({ field: 'created', dataType: 'datetime' })
    const period = quickPeriod(column, '2026-03-28', '2026-03-29')

    expect(period.upper).toBe(ComparatorEnum.LESS_THAN)
    expect(period.end).toBe('2026-03-30')
    expect(quickDate(period.end, true)?.toString()).toBe('2026-03-29')
    setQuickFilters(column, [[lowerBound, period.start], [period.upper, period.end]])
    expect(quickEditor(column)).toBe('date')

    // A precise time set by an advanced editor must not be rounded to a day.
    setQuickFilters(column, [[lowerBound, '2026-03-28T15:00:00']])
    expect(quickEditor(column)).toBe('conditions')
  })

  it('keeps dates inclusive and handles leap months and year rollover', () => {
    const date = new TableColumn({ field: 'date', dataType: 'dateSimple' })
    expect(quickPeriod(date, undefined, '2024-02-29')).toMatchObject({ end: '2024-02-29', upper: upperBound })
    const month = new TableColumn({ field: 'period', dataType: 'yearMonth' })
    expect(quickPeriod(month, '2024-02', '2024-12')).toEqual({
      start: '2024-02-01',
      end: '2025-01-01',
      upper: ComparatorEnum.LESS_THAN,
    })
  })

  it('preserves fixed constraints and handles zero and amounts restored from a URL', () => {
    const fixed = new FilterItem({ field: 'amount', nonInteractive: true, comparator: lowerBound, value: -50 })
    const column = new TableColumn({
      field: 'amount',
      dataType: 'currency',
      filters: [fixed],
      filterComponentProps: { currency: '€', fractionDigits: 2 },
    })

    setQuickFilters(column, [[lowerBound, '-2.50'], [upperBound, 0]])
    expect(quickEditor(column)).toBe('range')
    expect(quickNumberLabel(column, 0, 'en-US')).toBe('€0.00')
    expect(column.filterDbQuery.map(item => item.value)).toEqual([-50, '-2.50', 0])
    setQuickFilters(column, [])
    expect(column.filters.map(item => item.id)).toEqual([fixed.id])
  })

  it('keeps percentage points in their original scale and respects restricted comparators', () => {
    const column = new TableColumn({ field: 'rate', dataType: 'percent' })
    expect(quickNumberLabel(column, 12.5, 'en-US')).toBe('12.5 %')
    column.comparators = [ComparatorEnum.EQUAL]
    expect(quickEditor(column)).toBe('conditions')
  })

  it('uses the displayed UTC day for timestamps even in Prague across DST', () => {
    const column = new TableColumn({ field: 'instant', dataType: 'timestamp' })
    const period = quickPeriod(column, '2026-03-29', '2026-03-29')
    setQuickFilters(column, [[lowerBound, period.start], [period.upper, period.end]])

    const matches = (rowValue: string) => column.filters.every(filter => handleFilterData({
      comparator: filter.comparator,
      rowValue,
      value: filter.value,
      dataType: filter.dataType,
      timeZone: 'Europe/Prague',
      useUtc: false,
      textFnc: value => value,
    }))

    expect(matches('2026-03-28T23:30Z')).toBe(false)
    expect(matches('2026-03-29T22:30Z')).toBe(true)
    expect(matches('2026-03-30T00:00Z')).toBe(false)
  })

  it('restores numeric amounts alongside a fixed lower bound', () => {
    const fixed = new FilterItem({ field: 'salary', comparator: lowerBound, value: 1000, nonInteractive: true })
    const column = new TableColumn({ field: 'salary', dataType: 'currency', filtersPredefined: [fixed] })
    const result = tableTransformColumns({
      internalColumns: [column],
      defaultSchema: `filters=[salary].[${lowerBound}].[1000],[salary].[${lowerBound}].[140000],[salary].[${upperBound}].[155000]`,
      urlSchema: '',
      modifiers: {},
    })
    expect(result.columns[0]?.filters.map(item => item.value)).toEqual([1000, 140000, 155000])
  })

  it('counts both endpoints and repeated values in a local histogram', () => {
    const values = [-2, 0, 0, 1, 5]
    expect(tableRangePreview(values, tableLocalRange(values), 0, 1).count).toBe(3)
    expect(tableLocalRange([])).toBeUndefined()
    expect(quickEditor(new TableColumn({ field: 'amount', dataType: 'decimal' }))).toBe('conditions')
  })

  it('uses the same filter formatter for previews and restored conditions', () => {
    const column = new TableColumn({
      field: 'cents',
      dataType: 'currency',
      filterFormat: row => row.cents / 100,
    })
    setQuickFilters(column, [[lowerBound, 150]])
    const [restored] = tableMergeColumns({
      propsColumns: [column],
      stateColumns: [getStateColumnData(column)],
    })
    const row: IItem = { cents: 10000 }
    expect(getFilterRowValue(row, column)).toBe(100)
    expect(getFilterRowValue(row, restored!.filters[0]!)).toBe(100)
  })
})
