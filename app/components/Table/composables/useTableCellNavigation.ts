// Types
import type { ITableProps } from '../types/table-props.type'

// Models
import type { TableColumn } from '../models/table-column.model'

// Functions
import { tableEditMoveCell } from '../functions/table-edit-move-cell'
import { tableIsCellEditable } from '../functions/table-is-cell-editable'
import { tableIsEditorPopupOpen } from '../functions/table-is-editor-popup-open'
import { isTableBooleanCheckbox, tableToggleBooleanCell } from '../functions/table-toggle-boolean-cell'

// Store
import type { useTableStore } from '../stores/table.store'

export function useTableCellNavigation(
  store: ReturnType<typeof useTableStore>,
  editable: Ref<ITableProps['editable']>,
) {
  // Store
  const {
    selectedCell,
    cellEdit,
    tableEl,
    rows,
    rowKey,
    visibleColumns,
    isCardView,
    virtualScrollEl,
  } = store

  // Focus management
  let pendingFocus = false
  let leavingGrid = false

  function findSelectedCell() {
    const selected = selectedCell.value

    if (!selected) {
      return
    }

    return Array.from(tableEl.value?.querySelectorAll<HTMLElement>('.td[data-key][data-field]:not([data-slot="detail"] .td)') ?? [])
      .find(el => el.dataset.key === String(selected.rowKey) && el.dataset.field === selected.field)
  }

  // Keep a rendered cell tabbable when the selected cell scrolls out of view.
  function updateTabStop() {
    const cells = Array.from(tableEl.value?.querySelectorAll<HTMLElement>('.td[data-editable][data-key][data-field]:not([data-slot="detail"] .td)') ?? [])

    const selected = findSelectedCell()
    const tabStop = isCardView.value ? undefined : selected && cells.includes(selected) ? selected : cells[0]

    for (const cell of cells) {
      cell.tabIndex = cell === tabStop ? 0 : -1
    }
  }

  function focusSelectedCell() {
    if (isCardView.value || !pendingFocus || cellEdit.value.length) {
      return
    }

    const el = findSelectedCell()

    if (!el) {
      return
    }

    pendingFocus = false

    el.focus({ preventScroll: true })
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }

  async function revealSelection() {
    if (isCardView.value) {
      return
    }

    pendingFocus = true
    await nextTick()

    if (isCardView.value || !pendingFocus || cellEdit.value.length) {
      return
    }

    if (!findSelectedCell()) {
      const row = rows.value.find(row => row[rowKey.value] === selectedCell.value?.rowKey)
      const index = row ? store.getRowLineIndex(row) : -1
      const columnIndex = visibleColumns.value.findIndex(column => column.field === selectedCell.value?.field)

      // If the selected cell is not in the rendered window, scroll to it.
      if (index < 0 || columnIndex < 0) {
        pendingFocus = false
        selectedCell.value = undefined

        return
      }

      virtualScrollEl.value?.scrollTo?.(index)
      virtualScrollEl.value?.scrollToColumn?.(columnIndex)
      virtualScrollEl.value?.triggerScrollEvent?.()
      await nextTick()
    }

    focusSelectedCell()
  }

  // Rendered cells and selection
  useMutationObserver(tableEl, () => {
    updateTabStop()
    focusSelectedCell()
  }, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'data-key', 'data-field', 'data-editable'],
  })

  watch([tableEl, selectedCell, isCardView], updateTabStop, { flush: 'post' })

  watch(selectedCell, () => {
    if (selectedCell.value) {
      void revealSelection()
    } else {
      pendingFocus = false
    }
  })

  watch(() => cellEdit.value.length, (current, previous) => {
    if (current) {
      pendingFocus = false
    } else if (previous && selectedCell.value && !leavingGrid) {
      void revealSelection()
    }

    leavingGrid = false
  })

  // Selection after row or column changes
  watch([() => [...rows.value], visibleColumns], () => {
    const selected = selectedCell.value

    if (selected) {
      const hasRow = rows.value.some(row => row[rowKey.value] === selected.rowKey)
      const hasColumn = visibleColumns.value.some(column => {
        return column.field === selected.field
      })

      if (!hasRow || !hasColumn) {
        selectedCell.value = undefined
        store.cancelCellEdit()
      }
    }

    // Keys can survive a refresh while the objects held by the editors do not.
    const hasInvalidEdit = cellEdit.value.some(edit => {
      const isDraft = store.rowEditConfig.value?.isDraft?.(edit.row)
      const hasRow = isDraft || rows.value.some(row => toRaw(row) === toRaw(edit.row))
      const hasColumn = visibleColumns.value.some(column => {
        return column.field === edit.column.field
          && tableIsCellEditable(edit.row, column)
      })

      return !hasRow || !hasColumn
    })

    if (hasInvalidEdit) {
      store.cancelCellEdit()
    }
  }, { flush: 'sync' })

  // Focused cell
  useEventListener(tableEl, 'focusin', (ev: FocusEvent) => {
    const el = ev.target

    if (isCardView.value || !(el instanceof HTMLElement)) {
      return
    }

    const cell = el.closest<HTMLElement>('.td[data-editable]')

    if (!cell) {
      return
    }

    const row = rows.value.find(row => String(row[rowKey.value]) === cell.dataset.key)

    if (row && (selectedCell.value?.rowKey !== row[rowKey.value] || selectedCell.value?.field !== cell.dataset.field)) {
      selectedCell.value = { rowKey: row[rowKey.value], field: cell.dataset.field! }
    }
  })

  // Starting an edit
  function replaceFocusedInput(text: string) {
    void nextTick(() => {
      // The editor is mounted by now, but `useTableRowEditing` focuses it one
      // tick later, so the control cannot be looked up through `activeElement`
      const editor = findSelectedCell()?.querySelector('.active-edit-cell')
      const input = editor?.matches('[data-slot="control"]')
        ? editor
        : editor?.querySelector('[data-slot="control"]')

      if (
        (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement)
        && input.matches('[data-slot="control"]:not([disabled]):not([readonly])')
      ) {
        input.value = text
        input.dispatchEvent(new Event('input', { bubbles: true }))
      }
    })
  }

  function startEditing(row: IItem, column: TableColumn, text?: string) {
    if (!tableIsCellEditable(row, column) || isTableBooleanCheckbox(column)) {
      return false
    }

    store.startCellEdit(row, column)

    if (text !== undefined) {
      replaceFocusedInput(text)
    }

    return true
  }

  // Keyboard navigation
  // Return false when native Tab should move focus out of the table.
  function moveSelection(ev: KeyboardEvent, target: HTMLElement, rowIndex: number, columnIndex: number) {
    const destination = tableEditMoveCell({
      rows: store.navigableRows.value,
      columns: visibleColumns.value,
      rowIndex,
      columnIndex,
      key: ev.key,
      shiftKey: ev.shiftKey,
      isCardView: isCardView.value,
    })

    if (
      destination && cellEdit.value.length > 1
      && cellEdit.value.some(edit => edit.row === destination.row && edit.column.field === destination.column.field)
    ) {
      selectedCell.value = {
        rowKey: destination.row[rowKey.value],
        field: destination.column.field,
      }

      void nextTick(() => {
        findSelectedCell()?.querySelector<HTMLElement>('.active-edit-cell [data-slot="control"], .active-edit-cell [tabindex]')?.focus({ preventScroll: true })
      })

      return true
    }

    leavingGrid = !destination && ev.key === 'Tab'

    if (cellEdit.value.length) {
      store.saveCellEditValue()
      store.cancelCellEdit()
    }

    // Move to the next cell.
    if (destination) {
      selectedCell.value = { rowKey: destination.row[rowKey.value], field: destination.column.field }
    } else if (ev.key === 'Tab') {
      // Focus the cell so native Tab skips the editor's controls.
      pendingFocus = false

      target.closest('.active-edit-cell')?.querySelectorAll<HTMLElement>('input, textarea, select, button, a, [tabindex]').forEach(el => el.tabIndex = -1)
      findSelectedCell()?.focus({ preventScroll: true })

      return false
    }

    return true
  }

  // Keyboard events
  // Esc also cancels an edit once focus has left the editor (e.g. after clicking
  // elsewhere). An open menu or dialog gets the key first, as it closes on Esc too
  useEventListener(document, 'keydown', (ev: KeyboardEvent) => {
    if (ev.key !== 'Escape' || ev.defaultPrevented || ev.isComposing || !cellEdit.value.length) {
      return
    }

    // Inside the editor, the table and row handlers take care of it
    if (ev.target instanceof Element && ev.target.closest('.active-edit-cell')) {
      return
    }

    if (document.querySelector('.floating-element')) {
      return
    }

    store.cancelCellEdit()
  })

  useEventListener(tableEl, 'keydown', (ev: KeyboardEvent) => {
    const target = ev.target

    if (isCardView.value || !(target instanceof HTMLElement) || ev.defaultPrevented || ev.isComposing) {
      return
    }

    // Keys typed inside a row's detail panel are the panel's (a nested Table keeps its own)
    if (target.closest('[data-slot="detail"]')) {
      return
    }

    // Alt+↓ / Alt+↑ on a cell opens or closes its row's detail (an open editor keeps the keys: Alt+↓ opens a Select)
    if (ev.altKey) {
      const isDetailKey = (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') && !ev.ctrlKey && !ev.metaKey && !ev.shiftKey
      const cell = target.closest<HTMLElement>('.td[data-key]')

      if (isDetailKey && store.hasRowDetail.value && !cellEdit.value.length && cell?.dataset.key !== undefined) {
        store.expandRow(cell.dataset.key, ev.key === 'ArrowDown')
        ev.preventDefault()
        ev.stopPropagation()
      }

      return
    }

    const editMode = editable.value ?? false
    const enabled = editMode === true
      || (typeof editMode === 'object' && (!editMode.view || editMode.view === 'row'))

    const editing = cellEdit.value.length > 0
    const isRowEdit = editing ? store.cellEditMode.value === 'row' : typeof editMode === 'object' && editMode.mode === 'row'

    if (!enabled || isRowEdit || !selectedCell.value) {
      return
    }

    if (editing) {
      const editor = target.closest('.active-edit-cell')

      if (!editor) {
        return
      }

      // Let open pickers handle their keys.
      if (tableIsEditorPopupOpen(target)) {
        return
      }

      if (target instanceof HTMLTextAreaElement && ev.key === 'Enter' && !ev.ctrlKey && !ev.metaKey) {
        return
      }
    } else if (target !== findSelectedCell()) {
      return
    }

    // While grouped the rows move in the order shown, past the group rows and collapsed groups
    const navigableRows = store.navigableRows.value
    const rowIndex = navigableRows.findIndex(row => row[rowKey.value] === selectedCell.value?.rowKey)
    const columnIndex = visibleColumns.value.findIndex(column => column.field === selectedCell.value?.field)
    const row = navigableRows[rowIndex]
    const column = visibleColumns.value[columnIndex]

    if (!row || !column) {
      return
    }

    if (!editing && (ev.key === ' ' || ev.key === 'Enter') && !ev.ctrlKey && !ev.metaKey && isTableBooleanCheckbox(column)) {
      if (!ev.repeat) {
        tableToggleBooleanCell(store, row, column)
      }
    } else if (ev.key === 'Escape' && editing) {
      store.cancelCellEdit()
    } else if (editing && ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) {
      store.saveCellEditValue()
      store.cancelCellEdit()
    } else if ((editing && ev.key === 'Enter') || ev.key === 'Tab' || (!editing && ev.key.startsWith('Arrow'))) {
      if (ev.ctrlKey || ev.metaKey) {
        return
      }

      if (!moveSelection(ev, target, rowIndex, columnIndex)) {
        return
      }
    } else if (!editing && !ev.ctrlKey && !ev.metaKey
      && (ev.key === 'Enter' || ev.key === 'F2' || ev.key.length === 1)) {
      if (!startEditing(row, column, ev.key.length === 1 ? ev.key : undefined)) {
        return
      }
    } else {
      return
    }

    ev.preventDefault()
    ev.stopPropagation()
  })
}
