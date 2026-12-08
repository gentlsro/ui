import { describe, expect, it, vi } from 'vitest'
import type { IPivotCurrentViewExport } from '../types/pivot-export.type'
import { buildPivotCurrentViewSheet, buildPivotCurrentViewXlsxRows, exportPivotData } from './pivot-export-data'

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

  it('writes the merges as spans on their top-left cells and the headers in bold', async () => {
    const rows = buildPivotCurrentViewXlsxRows(buildPivotCurrentViewSheet(currentView), 2)

    expect(rows[0]).toEqual([
      { value: 'Center', fontWeight: 'bold', rowSpan: 2 },
      { value: 'Car', fontWeight: 'bold', rowSpan: 2 },
      { value: '2026', fontWeight: 'bold', columnSpan: 2 },
      null,
      { value: 'Grand Total', fontWeight: 'bold', rowSpan: 2 },
    ])
    expect(rows[2]).toEqual(['North', 'Truck', 100, 40, 100])

    const { default: writeXlsxFile } = await import('write-excel-file/browser')

    expect((await writeXlsxFile(rows).toBlob()).size).toBeGreaterThan(1000)
  })
})

describe('exportPivotData', () => {
  it('passes raw source rows through unchanged', () => {
    const rows = [{ id: 1, occurredAt: new Date('2026-08-11T12:00:00Z') }]

    exportPivotData({
      fileName: 'raw-pivot',
      format: 'json',
      raw: true,
      rawData: rows,
    })

    expect(exportMocks.json).toHaveBeenCalledWith({
      fileName: 'raw-pivot',
      data: rows,
    })
    expect(exportMocks.json.mock.calls[0]![0].data).toBe(rows)
  })

  it.each(['csv', 'xlsx'] as const)('propagates a failed raw %s export', async format => {
    exportMocks[format].mockRejectedValueOnce(new Error('Spreadsheet load failed'))

    await expect(exportPivotData({
      fileName: 'raw-pivot',
      format,
      raw: true,
      rawData: [{ amount: 12 }],
    })).rejects.toThrow('Spreadsheet load failed')
  })
})
