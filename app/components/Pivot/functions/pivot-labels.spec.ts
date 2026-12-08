import { describe, expect, it } from 'vitest'
import { pivotTransformDataCore } from './pivot-transform-data-core'
import { buildVisiblePivotValueColumns } from './pivot-column-collapse'

/**
 * The grand total label is translated and reaches the worker as a string (column and header labels). The subtotal
 * row labels are checked in the browser (release-pivot-interactions, "Pivot collapse buttons toggle child rows…").
 */

const CZECH = {
  grandTotal: 'Celkový součet',
}

const values = [
  { measureId: 'sum', field: 'amount', summaryType: 'SUM', widthResolved: '1px', _label: 'Součet', item: { _label: 'Součet' } },
  { measureId: 'count', field: 'amount', summaryType: 'COUNT', widthResolved: '1px', _label: 'Počet', item: { _label: 'Počet' } },
] as any[]
const rowFields = [
  { field: 'region', dataType: 'string', minWidth: 1, width: '1px', widthResolved: '1px', resizable: true },
  { field: 'city', dataType: 'string', minWidth: 1, width: '1px', widthResolved: '1px', resizable: true },
] as any[]
const data = [{ region: 'Morava', city: 'Brno', year: '2024', amount: 1 }]

describe('pivot total labels', () => {
  it('labels the grand total value columns built by the transform', () => {
    const result = pivotTransformDataCore({
      data,
      rows: rowFields,
      columns: [{ field: 'year' }],
      values,
      grandTotalLabel: CZECH.grandTotal,
    } as any)
    const grandTotalColumns = result.valueColumns.filter(column => column.isGrandTotal)

    expect(grandTotalColumns.map(column => column.label)).toEqual(['Celkový součet / Součet', 'Celkový součet / Počet'])
    expect(result.valueHeaderRows.flat().filter(cell => cell.id.startsWith('header:grand-total')).map(cell => cell.label))
      .toEqual(['Celkový součet', 'Součet', 'Počet'])
  })

  it('labels the grand total of the visible header and columns', () => {
    const result = pivotTransformDataCore({ data, rows: rowFields, columns: [{ field: 'year' }], values } as any)
    const visible = buildVisiblePivotValueColumns({
      columnFields: [{ field: 'year' }] as any,
      valueFields: values,
      tree: result.columnTree,
      collapsedColumnGroupIds: new Set(),
      allValueColumns: result.valueColumns,
      grandTotalLabel: CZECH.grandTotal,
    })

    expect(visible.valueColumns.filter(column => column.isGrandTotal).map(column => column.label))
      .toEqual(['Celkový součet / Součet', 'Celkový součet / Počet'])
    expect(visible.valueHeaderRows[0]!.at(-1)?.label).toBe('Celkový součet')
  })
})
