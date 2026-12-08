import type {
  IPivotCurrentViewExport,
  PivotExportFormat,
} from '../types/pivot-export.type'
import { tableExportCsv } from '../../Table/functions/table-export-csv'
import { tableExportJson } from '../../Table/functions/table-export-json'
import { tableExportXlsx } from '../../Table/functions/table-export-xlsx'
import {
  EXPORT_SHEET_NAME,
  saveFile,
  toCsv,
  xlsxCell,
} from '../../Table/functions/table-export-file'

/** A merged block of the sheet: its top-left cell (0-based) and how many rows and columns it spans. */
export type IPivotSheetMerge = {
  row: number
  column: number
  rowSpan: number
  columnSpan: number
}

/** The current view as a sheet: its rows (header rows first, a merged block's other cells empty) and merged blocks. */
export type IPivotCurrentViewSheet = {
  rows: unknown[][]
  merges: IPivotSheetMerge[]
}

export function buildPivotCurrentViewSheet(payload: IPivotCurrentViewExport): IPivotCurrentViewSheet {
  const headerRowCount = Math.max(payload.valueHeaders.length, 1)
  const rowHeaderCount = payload.rowHeaders.length
  const width = rowHeaderCount + payload.columns.length
  const rows: unknown[][] = Array.from(
    { length: headerRowCount },
    () => Array.from({ length: width }).fill(null),
  )
  const merges: IPivotSheetMerge[] = []

  payload.rowHeaders.forEach((header, index) => {
    rows[0]![index] = header.label

    if (headerRowCount > 1) {
      merges.push({ row: 0, column: index, rowSpan: headerRowCount, columnSpan: 1 })
    }
  })

  const occupied = Array.from(
    { length: headerRowCount },
    () => Array.from({ length: payload.columns.length }).fill(false),
  )

  payload.valueHeaders.forEach((headerRow, rowIndex) => {
    let columnIndex = 0

    for (const cell of headerRow) {
      while (columnIndex < payload.columns.length && occupied[rowIndex]![columnIndex]) {
        columnIndex++
      }

      rows[rowIndex]![rowHeaderCount + columnIndex] = cell.label

      const endRow = Math.min(rowIndex + cell.rowspan, headerRowCount) - 1
      const endColumn = Math.min(columnIndex + cell.colspan, payload.columns.length) - 1

      if (endRow > rowIndex || endColumn > columnIndex) {
        merges.push({
          row: rowIndex,
          column: rowHeaderCount + columnIndex,
          rowSpan: endRow - rowIndex + 1,
          columnSpan: endColumn - columnIndex + 1,
        })
      }

      for (let row = rowIndex; row <= endRow; row++) {
        for (let column = columnIndex; column <= endColumn; column++) {
          occupied[row]![column] = true
        }
      }

      columnIndex += cell.colspan
    }
  })

  rows.push(...payload.rows.map(row => [
    ...row.rowHeaders,
    ...row.values,
  ]))

  return { rows, merges }
}

/** The sheet as `write-excel-file` rows: a merged block's spans on its top-left cell, the header rows in bold. */
export function buildPivotCurrentViewXlsxRows(sheet: IPivotCurrentViewSheet, headerRowCount: number) {
  const mergeAt = new Map(sheet.merges.map(merge => [`${merge.row}:${merge.column}`, merge]))
  // The cells a merged block covers besides its top-left one must stay empty
  const covered = new Set<string>()

  for (const { row, column, rowSpan, columnSpan } of sheet.merges) {
    for (let r = row; r < row + rowSpan; r++) {
      for (let c = column; c < column + columnSpan; c++) {
        if (r !== row || c !== column) {
          covered.add(`${r}:${c}`)
        }
      }
    }
  }

  return sheet.rows.map((row, rowIndex) => row.map((value, columnIndex) => {
    const key = `${rowIndex}:${columnIndex}`
    const cell = xlsxCell(value)
    const merge = mergeAt.get(key)

    if (covered.has(key)) {
      return null
    }

    if (cell === null || (rowIndex >= headerRowCount && !merge)) {
      return cell
    }

    // A typed cell keeps its own object (a date's format); a plain value becomes `{ value }`
    const base = typeof cell === 'object' && !(cell instanceof Date) ? cell : { value: cell }

    return {
      ...base,
      ...(rowIndex < headerRowCount && { fontWeight: 'bold' as const }),
      ...(merge && merge.rowSpan > 1 && { rowSpan: merge.rowSpan }),
      ...(merge && merge.columnSpan > 1 && { columnSpan: merge.columnSpan }),
    }
  }))
}

async function exportPivotCurrentViewXlsx(payload: {
  fileName: string
  data: IPivotCurrentViewExport
}) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser')
  const headerRowCount = Math.max(payload.data.valueHeaders.length, 1)
  const rows = buildPivotCurrentViewXlsxRows(buildPivotCurrentViewSheet(payload.data), headerRowCount)
  const blob = await writeXlsxFile(rows, { sheet: EXPORT_SHEET_NAME }).toBlob()

  saveFile(blob, `${payload.fileName}.xlsx`)
}

function exportPivotCurrentViewCsv(payload: {
  fileName: string
  data: IPivotCurrentViewExport
}) {
  const header = [
    ...payload.data.rowHeaders.map(item => item.label),
    ...payload.data.columns.map(column => column.label),
  ]
  const rows = payload.data.rows.map(row => [
    ...row.rowHeaders,
    ...row.values,
  ])

  saveFile(toCsv({ header, rows }), `${payload.fileName}.csv`, 'text/csv;charset=utf-8')
}

function exportPivotCurrentViewJson(payload: {
  fileName: string
  data: IPivotCurrentViewExport
}) {
  saveFile(JSON.stringify(payload.data, null, 2), `${payload.fileName}.json`, 'application/json')
}

export function exportPivotData<T extends IItem>(payload: {
  fileName: string
  format: PivotExportFormat
  raw: boolean
  rawData: T[]
  currentView?: IPivotCurrentViewExport
}) {
  const { fileName, format, raw, rawData, currentView } = payload

  if (raw) {
    const rawPayload = { fileName, data: rawData }

    if (format === 'xlsx') {
      return tableExportXlsx(rawPayload)
    }

    if (format === 'csv') {
      return tableExportCsv(rawPayload)
    }

    return tableExportJson(rawPayload)
  }

  if (!currentView) {
    throw new Error('Current Pivot view is required for a transformed export')
  }

  const currentViewPayload = { fileName, data: currentView }

  if (format === 'xlsx') {
    return exportPivotCurrentViewXlsx(currentViewPayload)
  }

  if (format === 'csv') {
    return exportPivotCurrentViewCsv(currentViewPayload)
  }

  return exportPivotCurrentViewJson(currentViewPayload)
}
