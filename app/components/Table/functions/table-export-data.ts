// Types
import type { ITableExport } from '../types/table-export.type'

// Models
import type { TableColumn } from '../models/table-column.model'

/** The columns' keys in the exported records: columns that share a label get `Name`, `Name (2)` */
function getUniqueLabels(columns: TableColumn[]) {
  const labels = new Set<string>()

  for (const col of columns) {
    const label = col._label || col.field
    let unique = label

    for (let count = 2; labels.has(unique); count++) {
      unique = `${label} (${count})`
    }

    labels.add(unique)
  }

  return [...labels]
}

export async function tableExportData(payload: {
  rows: IItem[]
  columns: TableColumn[]
  filename?: string | (() => string)
  exportDefinition: ITableExport
}) {
  const {
    rows,
    columns,
    filename = `data-${formatDatePattern(now(), 'YYYY-MM-DD HH:mm:ss')}`,
    exportDefinition,
  } = payload

  const fileName = typeof filename === 'function' ? filename() : filename
  const labels = getUniqueLabels(columns)
  const data = rows.map(row => {
    const rowData: any = {}

    columns.forEach((col, idx) => {
      const colValueRaw = col.valueGetter(row)
      const colValue = col.format?.(row, colValueRaw)
        ?? parseValue(colValueRaw, col.dataType, {
          dateFormat: 'YYYY-MM-DD HH:mm:ss',
        })
        ?? colValueRaw

      rowData[labels[idx]!] = colValue
    })

    return rowData
  })

  return exportDefinition.fnc({ fileName, data })
}
