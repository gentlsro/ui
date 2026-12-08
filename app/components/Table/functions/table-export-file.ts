import type { Cell } from 'write-excel-file/browser'

// The spreadsheet writers (ported from gentl-solid's table-export.ts) take a plain grid, a header and rows of values,
// so the Table's and the Pivot's exports share them. CSV is built in; XLSX goes through `write-excel-file`, imported
// only when an export runs (its own chunk).

/** A sheet to export: one label per column, one value per column in each row. */
export type IExportGrid = {
  header: string[]
  rows: unknown[][]
}

/** The name of the exported sheet. */
export const EXPORT_SHEET_NAME = 'Generated'

/**
 * Records as a grid (what SheetJS's `json_to_sheet` did): a column per key, in the order the keys first appear, a
 * record's missing key empty.
 */
export function recordsToGrid(records: readonly unknown[]): IExportGrid {
  const keys = new Set<string>()

  for (const record of records) {
    if (record && typeof record === 'object') {
      Object.keys(record).forEach(key => keys.add(key))
    }
  }

  const header = [...keys]

  return {
    header,
    rows: records.map(record => header.map(key => (record as Record<string, unknown> | null)?.[key])),
  }
}

// A number written as text, plain (`-12.50`, `+1`) or as `Intl.NumberFormat` writes it (`-1,500.5`, cs `-1 234,5`, a
// percent `-0.25%`): nothing a formula could run. `Intl` groups with no-break spaces, never a plain space, so a phone
// number (`+420 600 000 000`) is still guarded.
const NUMBER_TEXT = /^[+-]?(?:\d+|\d{1,3}(?:[,.'\xA0\u202F]\d{3})+)(?:[.,]\d+)?(?:\xA0?%)?$/

/**
 * A spreadsheet reads a text cell that starts with `=`, `+`, `-`, `@`, a tab or a carriage return as a formula (CSV
 * injection, OWASP). Such text gets a leading `'`, which spreadsheets show as text; a number written as text is left
 * as it is.
 */
export function guardFormula(text: string): string {
  if (NUMBER_TEXT.test(text)) {
    return text
  }

  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
}

/** A value as export text: dates as ISO strings, objects as JSON, `null` and `undefined` empty. */
export function exportText(value: unknown): string {
  if (isNil(value)) {
    return ''
  }

  if (typeof value === 'string') {
    return value
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : value.toISOString()
  }

  if (typeof value === 'object') {
    // Temporal objects, DateValue and anything else with `toJSON`: their JSON (an ISO string for dates)
    const json = 'toJSON' in value && typeof value.toJSON === 'function' ? value.toJSON() : value

    return typeof json === 'string' ? json : JSON.stringify(json)
  }

  return typeof value === 'symbol' || typeof value === 'function' ? '' : String(value)
}

/** RFC 4180: a field with a quote, the separator, CR or LF is quoted, and its quotes doubled. */
function csvField(text: string, separator: string) {
  return /["\r\n]/.test(text) || text.includes(separator) ? `"${text.replaceAll('"', '""')}"` : text
}

/**
 * The grid as CSV (RFC 4180: CRLF between records, quoted fields), every text cell guarded against formula injection
 * (the header too), starting with a UTF-8 byte order mark so Excel reads accented text right.
 */
export function toCsv(grid: IExportGrid, separator = ','): string {
  const line = (cells: readonly unknown[]) => cells
    .map(cell => {
      const text = exportText(cell)

      return csvField(typeof cell === 'string' || typeof cell === 'object' ? guardFormula(text) : text, separator)
    })
    .join(separator)

  return `\uFEFF${[line(grid.header), ...grid.rows.map(line)].join('\r\n')}`
}

/** A cell for `write-excel-file`: numbers, booleans and dates keep their type, the rest is text (never a formula). */
export function xlsxCell(value: unknown): Exclude<Cell, undefined> {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null
  }

  if (typeof value === 'boolean') {
    return value
  }

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return { value, format: 'yyyy-mm-dd hh:mm:ss' }
  }

  const text = exportText(value)

  return text === '' ? null : text
}

/** The grid as an XLSX workbook with one sheet, the header in bold. */
export async function toXlsx(grid: IExportGrid): Promise<Blob> {
  const { default: writeXlsxFile } = await import('write-excel-file/browser')
  const header = grid.header.map(label => ({ value: label, fontWeight: 'bold' as const }))
  const rows = grid.rows.map(row => row.map(xlsxCell))

  return writeXlsxFile([header, ...rows], { sheet: EXPORT_SHEET_NAME }).toBlob()
}

/**
 * Saves `content` as a file through a temporary link. The object URL is revoked a moment later: revoking it right after
 * `click()` can cancel the download in Firefox and Safari.
 */
export function saveFile(content: Blob | string, fileName: string, type = 'text/plain;charset=utf-8') {
  const blob = typeof content === 'string' ? new Blob([content], { type }) : content
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.style.display = 'none'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
