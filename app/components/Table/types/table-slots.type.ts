// Types
import type { ITableGroup } from './table-group.type'
import type { ITableRowDetailContext } from './table-row-detail.type'

// Models
import type { TableColumn } from '../models/table-column.model'

/** What a cell slot (`#<field>`) gets */
export type ITableCellSlotProps<T extends IItem = IItem> = {
  row: T
  column: TableColumn<any>
  value: any
  index: number
  customData: IItem
}

/** What the `group-label` slot gets: a group row's name (its toggle and count stay beside it) */
export type ITableGroupLabelSlotProps<T extends IItem = IItem> = {
  group: ITableGroup<T>
  mode: 'card' | 'row'
}

/** What the `row` slot gets */
export type ITableRowSlotProps<T extends IItem = IItem> = {
  row: T
  index: number
  customData: IItem
}

/** What the `row-inside` slot gets */
export type ITableRowInsideSlotProps<T extends IItem = IItem> = ITableRowSlotProps<T> & {
  mode: 'card' | 'row'
}

/** What the `row-actions` slot gets */
export type ITableRowActionsSlotProps<T extends IItem = IItem> = {
  row: T
  mode: 'card' | 'row'
  isEditing: boolean
  isModified: boolean
  canEdit: boolean
  disabled: boolean
  isSaving: boolean
  error?: string
  edit: () => void
  save: () => void
  cancel: () => void
}

/** What the `row-detail` slot gets */
export type ITableRowDetailSlotProps<T extends IItem = IItem> = ITableRowDetailContext<T, any>

/** What the `row-detail-loading` slot gets */
export type ITableRowDetailLoadingSlotProps<T extends IItem = IItem> = {
  row: T
  mode: 'row' | 'card'
}

/** What the `row-detail-error` slot gets */
export type ITableRowDetailErrorSlotProps<T extends IItem = IItem> = {
  row: T
  error: unknown
  retry: () => void
}
