import { recordsToGrid, saveFile, toCsv } from './table-export-file'

export function tableExportCsv(payload: {
  fileName: string
  data: IItem[]
}) {
  const { fileName, data } = payload

  saveFile(toCsv(recordsToGrid(data)), `${fileName}.csv`, 'text/csv;charset=utf-8')
}
