import { describe, expect, it, vi } from 'vitest'
import type { IPivotCurrentViewExport } from '../types/pivot-export.type'
import { buildPivotCurrentViewSheet } from './pivot-export-data'

const exportMocks = vi.hoisted(() => ({
  csv: vi.fn(),
  json: vi.fn(),
  xlsx: vi.fn(),
}))

vi.mock('../../Table/functions/table-export-csv', () => ({
  tableExportCsv: exportMocks.csv,
}))

vi.mock('../../Table/functions/table-export-json', () => ({
  tableExportJson: exportMocks.json,
}))

vi.mock('../../Table/functions/table-export-xlsx', () => ({
  tableExportXlsx: exportMocks.xlsx,
}))

const currentView: IPivotCurrentViewExport = {
  rowHeaders: [
    { field: 'center', label: 'Center' },
    { field: 'car', label: 'Car' },
  ],
  valueHeaders: [
    [
      { label: '2026', colspan: 2, rowspan: 1, level: 0 },
      { label: 'Grand Total', colspan: 1, rowspan: 2, level: 0 },
    ],
    [
      { label: 'Revenue', colspan: 1, rowspan: 1, level: 1 },
      { label: 'Cost', colspan: 1, rowspan: 1, level: 1 },
    ],
  ],
  columns: [
    {
      label: '2026 / Revenue',
      columnPath: ['2026'],
      measureId: 'revenue-sum',
      valueField: 'revenue',
      isGrandTotal: false,
      isCollapsedGroupColumn: false,
    },
    {
      label: '2026 / Cost',
      columnPath: ['2026'],
      measureId: 'cost-sum',
      valueField: 'cost',
      isGrandTotal: false,
      isCollapsedGroupColumn: false,
    },
    {
      label: 'Grand Total',
      columnPath: ['__grand_total__'],
      measureId: 'revenue-sum',
      valueField: 'revenue',
      isGrandTotal: true,
      isCollapsedGroupColumn: false,
    },
  ],
  rows: [{
    kind: 'data',
    rowHeaders: ['North', 'Truck'],
    values: [100, 40, 100],
  }],
}

describe('buildPivotCurrentViewSheet', () => {
  it('places hierarchical headers and preserves typed aggregate values', () => {
    const sheet = buildPivotCurrentViewSheet(currentView)

    expect(sheet.rows).toEqual([
      ['Center', 'Car', '2026', null, 'Grand Total'],
      [null, null, 'Revenue', 'Cost', null],
      ['North', 'Truck', 100, 40, 100],
    ])
    expect(sheet.merges).toEqual([
      { row: 0, column: 0, rowSpan: 2, columnSpan: 1 },
      { row: 0, column: 1, rowSpan: 2, columnSpan: 1 },
      { row: 0, column: 2, rowSpan: 1, columnSpan: 2 },
      { row: 0, column: 4, rowSpan: 2, columnSpan: 1 },
    ])
  })
})
