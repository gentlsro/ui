// Types
import type { ITableProps } from '../types/table-props.type'
import type { IRowColumn } from '../types/table-row-column.type'
import type { TableColumn } from '../models/table-column.model'

// Functions
import { tableIsEditorPopupOpen } from '../functions/table-is-editor-popup-open'
import { isTableBooleanCheckbox, tableToggleBooleanCell } from '../functions/table-toggle-boolean-cell'

// Store
import type { useTableStore } from '../stores/table.store'

export function useTableRowEditing(
  tableStore: ReturnType<typeof useTableStore>,
  editable: Ref<ITableProps['editable']>,
) {
  // Store
  const {
    tableEl,
    rowKey,
    isCardView,
    selectedCell,
    cellEdit,
    isEditingRow,
  } = tableStore

  // Editing mode
  const isEditableRow = computed(() => {
    const config = editable.value

    if (typeof config !== 'object') {
      return !!config
    }

    return !config.view
      || (config.view === 'card' && isCardView.value)
      || (config.view === 'row' && !isCardView.value)
  })

  const isFullRowEdit = computed(() => {
    if (cellEdit.value.length) {
      return tableStore.cellEditMode.value === 'row'
    }

    return isEditableRow.value
      && (typeof editable.value === 'object' && editable.value.mode
        ? editable.value.mode === 'row'
        : isCardView.value)
  })

  // Row editing
  function handleEditRow(rowData: { row: IItem }) {
    if (!isFullRowEdit.value) {
      return
    }

    tableStore.startRowEdit(rowData.row, tableStore.visibleColumns.value)
  }

  function handleRowEditKeydown(row: IItem, ev: KeyboardEvent) {
    if ((!isFullRowEdit.value && !isCardView.value) || !isEditingRow(row) || ev.defaultPrevented || ev.isComposing) {
      return
    }

    const target = ev.target

    if (target instanceof Element && (tableIsEditorPopupOpen(target)
      || (ev.key === 'Enter' && target.closest('button, a, [role="button"]')))) {
      return
    }

    if (ev.key === 'Escape') {
      handleCancelEditCell()
    } else if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey
      || (isCardView.value && !isFullRowEdit.value && target instanceof Element
        && target.closest('.active-edit-cell') && !(target instanceof HTMLTextAreaElement)))) {
      handleSaveCellEditValue()
    } else {
      return
    }

    ev.preventDefault()
    ev.stopPropagation()
  }

  // Cell selection
  function isSelectedCell(row: IItem, column: IRowColumn) {
    return selectedCell.value?.rowKey === row[rowKey.value]
      && selectedCell.value?.field === column.column.field
  }

  function isCellControlEvent(ev?: MouseEvent) {
    if (!ev || !(ev.target instanceof Element) || !(ev.currentTarget instanceof Element)) {
      return false
    }

    const control = ev.target.closest('a, button, input, textarea, select, [contenteditable="true"]')

    return !!control && ev.currentTarget.contains(control)
  }

  async function handleSelectCell(
    rowData: { row: IItem },
    column: IRowColumn,
    ev?: MouseEvent,
  ) {
    if (isFullRowEdit.value || !column.isEditable || isCellControlEvent(ev)) {
      return false
    }

    ev?.preventDefault()
    ev?.stopPropagation()

    const isOtherCellEdited = () => cellEdit.value.length && !tableStore.getCellEdit(rowData.row, column.column.field)

    if (isOtherCellEdited() && tableStore.hasTypedAhead.value) {
      await tableStore.whenTypedAheadRead()
    }

    if (isOtherCellEdited()) {
      if (!tableStore.commitCell()) {
        return false
      }
    }

    selectedCell.value = {
      rowKey: rowData.row[rowKey.value],
      field: column.column.field,
    }

    if (ev instanceof PointerEvent && ev.pointerType === 'touch' && !isTableBooleanCheckbox(column.column)
      && !tableStore.getCellEdit(rowData.row, column.column.field)) {
      tableStore.startCellEdit(rowData.row, column.column)
    }

    return true
  }

  // Cell editing
  async function handleEditCell(
    rowData: { row: IItem },
    column: IRowColumn,
    e?: MouseEvent,
  ) {
    if (isFullRowEdit.value || !column.isEditable || tableStore.getCellEdit(rowData.row, column.column.field)
      || isCellControlEvent(e)) {
      return
    }

    e?.preventDefault()
    e?.stopPropagation()

    if (isTableBooleanCheckbox(column.column)) {
      handleToggleBoolean(rowData.row, column)

      return
    }

    if (isCardView.value
      ? cellEdit.value.length && !await tableStore.finishCellEdit()
      : !await handleSelectCell(rowData, column)) {
      return
    }

    tableStore.startCellEdit(rowData.row, column.column)
  }

  // Saving and cancellation
  async function handleSaveCellEditValue() {
    const editedRow = isFullRowEdit.value ? tableStore.editingRow.value : undefined
    const editedCell = cellEdit.value[0]

    if (await tableStore.finishCellEdit()) {
      if (editedRow) {
        restoreRowFocus(editedRow)
      } else if (isCardView.value && editedCell) {
        restoreCardCellFocus(editedCell)
      }
    }
  }

  function handleCancelEditCell() {
    const editedRow = isFullRowEdit.value ? tableStore.editingRow.value : undefined
    const editedCell = cellEdit.value[0]
    if (tableStore.cancelCellEdit()) {
      if (editedRow) {
        restoreRowFocus(editedRow)
      } else if (isCardView.value && editedCell) {
        restoreCardCellFocus(editedCell)
      }
    }
  }

  // Editor focus
  function restoreRowFocus(editedRow: IItem) {
    void nextTick(() => {
      Array.from(tableEl.value?.querySelectorAll<HTMLElement>('.row-edit-btn[data-key]') ?? [])
        .find(el => el.dataset.key === String(editedRow[rowKey.value]))
        ?.focus({ preventScroll: true })
    })
  }

  function restoreCardCellFocus({ row, column }: { row: IItem, column: TableColumn }) {
    void nextTick(() => {
      Array.from(tableEl.value?.querySelectorAll<HTMLElement>('[data-slot="card-cell"]') ?? [])
        .find(el => el.dataset.key === String(row[rowKey.value]) && el.dataset.field === column.field)
        ?.querySelector<HTMLElement>('.edit-btn')
        ?.focus({ preventScroll: true })
    })
  }

  function handleToggleBoolean(row: IItem, column: IRowColumn) {
    if (!isFullRowEdit.value && column.isEditable && isTableBooleanCheckbox(column.column)) {
      tableToggleBooleanCell(tableStore, row, column.column)
    }
  }

  return {
    isEditableRow,
    isFullRowEdit,
    isSelectedCell,
    handleEditRow,
    handleRowEditKeydown,
    handleSelectCell,
    handleEditCell,
    handleSaveCellEditValue,
    handleCancelEditCell,
    handleToggleBoolean,
  }
}
