import type { CSSProperties } from 'vue'

// Models
import type { TableColumn } from '../models/table-column.model'

export type IRowColumn = {
  id: string | number
  value: any
  valueFormatted: any
  displayComponent: any
  isEditable: boolean
  saving: boolean
  column: TableColumn
  isNumeric: boolean
  cellStyle: CSSProperties
  cellClass: ClassType
  link: { to?: string } & IItem
}
