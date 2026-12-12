import { describe, expect, it } from 'vitest'
import type { IPivotDataItem } from '../types/pivot-data-item.type'
import type { IPivotTransformResult } from '../types/pivot-transform-result.type'
import type { IPivotValueColumnItem } from '../types/pivot-value-column-item.type'
import { pivotTransformDataCore } from './pivot-transform-data-core'
import { createPivotValueLayout, resolvePivotDisplayedValueCells } from './pivot-resolve-value-item'

/**
 * Transform results carry values as typed arrays (one shared buffer per matrix, transferable from the worker);
 * value cells are built on demand for the rendered columns only, with the same content the old cell objects had
 */

// Stand-ins for the main-thread `PivotItem`s of the measures (a cell's `value`)
const SUM_ITEM = { field: 'amount', _label: 'Sum' }
const COUNT_ITEM = { field: 'amount', _label: 'Count' }
const VALUES = [
  { measureId: 'sum', field: 'amount', summaryType: 'SUM', widthResolved: '80px', _label: 'Sum', item: SUM_ITEM },
  { measureId: 'count', field: 'amount', summaryType: 'COUNT', widthResolved: '80px', _label: 'Count', item: COUNT_ITEM },
] as any[]
const COLUMNS = [{ field: 'year' }, { field: 'quarter' }] as any[]
const DATA = [
  { region: 'EU', year: '2024', quarter: 'Q1', amount: 10 },
  { region: 'EU', year: '2024', quarter: 'Q2', amount: 20 },
  { region: 'US', year: '2025', quarter: 'Q1', amount: 5 },
]

function transform(payload: { valuesOnRows?: boolean, values?: any[] } = {}) {
  return pivotTransformDataCore({
    data: DATA,
    rows: [{ field: 'region', dataType: 'string', minWidth: 1, width: '1px', widthResolved: '1px', resizable: true }] as any,
    columns: COLUMNS,
    values: payload.values ?? VALUES,
    valuesOnRows: payload.valuesOnRows,
  }) as IPivotTransformResult<any>
}

function cellsOf(result: IPivotTransformResult<any>, row: IPivotDataItem<any>, columns?: IPivotValueColumnItem<any>[]) {
  const layout = createPivotValueLayout({
    valueColumns: result.valueColumns,
    columnGroupKeys: result.columnGroupKeys,
    valueFields: VALUES,
  })

  return resolvePivotDisplayedValueCells({ row, columns: columns ?? result.valueColumns, layout })
}

function findRow(result: IPivotTransformResult<any>, kind: string, region?: string, measureId?: string) {
  return result.data.find(row => {
    return row.rowItem.kind === kind
      && (region === undefined || row.groupPath[0] === region)
      && (measureId === undefined || row.activeMeasureId === measureId)
  })!
}

describe('pivot value matrix', () => {
  it('builds cells like the former cell objects', () => {
    const result = transform()
    const eu = cellsOf(result, findRow(result, 'data', 'EU'))
    const euRow = findRow(result, 'data', 'EU')

    expect(eu.find(cell => cell.columnId === '2024/Q1:sum')).toEqual({
      id: `${euRow.valueItem.id}-2024/Q1:sum`,
      kind: 'data',
      columnId: '2024/Q1:sum',
      columnPath: ['2024', 'Q1'],
      measureId: 'sum',
      valueField: 'amount',
      value: SUM_ITEM,
      aggregated: 10,
      hasValue: true,
    })
    // An empty intersection of a data row has no value
    expect(eu.find(cell => cell.columnId === '2025/Q1:count')).toMatchObject({ aggregated: 0, hasValue: false })
    // A total row shows its aggregate wherever items fall into the cell
    expect(cellsOf(result, findRow(result, 'grandTotal')).find(cell => cell.columnId === 'grand-total:count'))
      .toMatchObject({ kind: 'grandTotal', aggregated: 3, hasValue: true, value: COUNT_ITEM })
  })
})
