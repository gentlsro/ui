import { recordsToGrid, saveFile, toXlsx } from './table-export-file'

export async function tableExportXlsx(payload: {
  fileName: string
  data: IItem[]
}) {
  const { fileName, data } = payload

  saveFile(await toXlsx(recordsToGrid(data)), `${fileName}.xlsx`)
}
