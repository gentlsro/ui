import type { TableColumn } from '../models/table-column.model'
import type { useTableStore } from '../stores/table.store'

import { tableIsCellEditable } from './table-is-cell-editable'

export async function tableToggleBooleanCell(store: ReturnType<typeof useTableStore>, row: IItem, column: TableColumn) {
  if (!tableIsCellEditable(row, column) || (store.cellEdit.value.length && store.cellEditMode.value === 'row')) {
    return
  }

  // A rejected draft may differ from the checkbox the user actually clicked.
  const pending = store.pendingCell(row, column.field)
  const displayed = pending ? pending.value : column.valueGetter(row)

  if (store.hasTypedAhead.value) {
    await store.whenTypedAheadRead()
  }

  if (store.cellEdit.value.length && !(store.isCardView.value ? await store.finishCellEdit() : store.commitCell())) {
    return
  }

  if (!store.isCardView.value) {
    store.selectedCell.value = {
      rowKey: row[store.rowKey.value],
      field: column.field,
    }
  }

  if (!store.startCellEdit(row, column)) {
    return
  }
  const edit = store.cellEdit.value[0]

  if (!edit) {
    return
  }

  // Negate the value as the check shows it: a 1 is checked, so it saves false.
  edit.value = parseBool(displayed) !== true
  if (store.isCardView.value) {
    await store.finishCellEdit()
  } else {
    store.commitCell()
  }
}

export function isTableBooleanCheckbox(column: TableColumn) {
  return isBooleanDataType(column.dataType) && !column.editComponent?.component
}
