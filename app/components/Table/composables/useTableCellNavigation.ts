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

/** What was typed on a cell while its editor is not there yet (its code may still load) */
type TypedAhead = {
  rowKey: unknown
  field: string

  /** Replaces the cell's value: the character or the pasted text that started the edit */
  text?: string

  /** The keys pressed after the edit started */
  keys: KeyboardEvent[]

  /** A press outside the table ends the edit, and the focus stays there */
  isLeft?: boolean
}

type QueuedCellKeys = {
  rowKey: unknown
  field: string
  keys: KeyboardEvent[]
}

const TEXT_CONTROL = 'input:not([type="hidden"], [type="checkbox"], [type="radio"]), textarea'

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
    isGrouped,
    bodyItems,
    groupLines,
    getItemGroup,
    getItemMore,
    getRowLineIndex,
    isGroupExpanded,
    toggleGroup,
    selectGroup,
    getGroupSelection,
  } = store

  // Focus management
  let pendingFocus = false
  let leavingGrid = false
  let editorFocus: { rowKey: string, field: string, control: HTMLElement } | undefined

  function isRowEditMode() {
    return store.isEditingCell.value
      ? store.cellEditMode.value === 'row'
      : typeof editable.value === 'object' && editable.value.mode === 'row'
  }

  function findCell(cell?: { rowKey: unknown, field: string }) {
    return cell && Array.from(tableEl.value?.querySelectorAll<HTMLElement>('.td[data-key][data-field]:not([data-slot="detail"] .td)') ?? [])
      .find(el => el.dataset.key === String(cell.rowKey) && el.dataset.field === cell.field)
  }

  function findSelectedCell() {
    return findCell(selectedCell.value)
  }

  // Keep a rendered cell tabbable when the selected cell scrolls out of view.
  function updateTabStop() {
    const cells = Array.from(tableEl.value?.querySelectorAll<HTMLElement>('.td[data-editable][data-key][data-field]:not([data-slot="detail"] .td)') ?? [])

    const selected = findSelectedCell()
    const tabStop = isCardView.value || isRowEditMode()
      ? undefined
      : selected && cells.includes(selected) ? selected : cells[0]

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
    revealBelowPinned(el)
  }

  function findEditor(key: string, field: string) {
    const cell = Array.from(tableEl.value?.querySelectorAll<HTMLElement>('.td[data-editing]') ?? [])
      .find(el => el.dataset.key === key && el.dataset.field === field)
    const editor = cell?.querySelector<HTMLElement>('.active-edit-cell')
    const controls = '[data-slot="control"], [role="checkbox"], input:not([type="hidden"], [data-slot="input"][tabindex="-1"]), textarea, select'

    return editor?.matches(controls)
      ? editor
      : editor?.querySelector<HTMLElement>(controls)
        ?? (editor?.matches('[tabindex]') ? editor : editor?.querySelector<HTMLElement>('[tabindex]:not([tabindex="-1"])'))
  }

  function restoreEditFocus() {
    if (editorFocus) {
      findEditor(editorFocus.rowKey, editorFocus.field)?.focus({ preventScroll: true })
    }
  }

  let waitingForEditor = false

  // Belongs to one cell's edit, from its start until its editor has the focus
  let typedAhead: TypedAhead | undefined

  // Keys typed on another focused cell while the first cell's editor is still loading
  let queuedCellKeys: QueuedCellKeys | undefined

  watch(cellEdit, ([edit], [previous]) => {
    const key = edit?.row[rowKey.value]

    // (refreshed rows go on with the same edit)
    if (edit && previous && key === previous.row[rowKey.value] && edit.column.field === previous.column.field) {
      return
    }

    waitingForEditor = false
    typedAhead = edit && { rowKey: key, field: edit.column.field, keys: [] }
    store.hasTypedAhead.value = false

    if (!edit && previous && queuedCellKeys) {
      const queued = queuedCellKeys
      queuedCellKeys = undefined
      queueMicrotask(() => replayQueuedCellKeys(queued))
    }
  }, { flush: 'sync' })

  function revealEditor() {
    const control = waitingForEditor && typedAhead && findEditor(String(typedAhead.rowKey), typedAhead.field)

    if (!control) {
      return
    }

    waitingForEditor = false

    if (!typedAhead!.isLeft) {
      control.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      revealBelowPinned(control)
    }

    void openEditor(control, typedAhead!)
  }

  /** Gives a mounted editor what was typed ahead of it and the focus, then ends the edit if that was asked for */
  async function openEditor(control: HTMLElement, typed: TypedAhead) {
    const edit = cellEdit.value[0]

    if (store.hasTypedAhead.value) {
      // (an input takes text from the tick after it mounted, and the edit has it a tick later)
      await nextTick()

      if (typedAhead === typed) {
        applyTypedText(typed)
        await nextTick()
      }
    }

    if (typedAhead !== typed) {
      return
    }

    if (!typed.isLeft && !queuedCellKeys) {
      focusEditor(control)
    }

    typedAhead = undefined
    store.hasTypedAhead.value = false

    if (typed.isLeft) {
      leaveCell()

      return
    }

    // Enter and Tab go through the editor as if pressed in it; the keys after them belong to the cell they moved to
    const selected = selectedCell.value

    for (const key of typed.keys) {
      const target = cellEdit.value[0] === edit
        ? control
        : selectedCell.value !== selected ? findSelectedCell() : undefined

      target?.dispatchEvent(new KeyboardEvent('keydown', key))
    }
  }

  function applyTypedText(typed: TypedAhead) {
    const editor = findCell(typed)?.querySelector<HTMLElement>('.active-edit-cell')
    const input = editor?.matches(TEXT_CONTROL) ? editor : editor?.querySelector(TEXT_CONTROL)

    if (!(input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) || input.disabled || input.readOnly) {
      return
    }

    const end = typed.keys.findIndex(({ key }) => key.length > 1 && key !== 'Backspace')
    const keys = typed.keys.splice(0, end < 0 ? typed.keys.length : end)

    if (typed.text === undefined && !keys.length) {
      return
    }

    input.value = keys.reduce(
      (text, { key }) => key === 'Backspace' ? [...text].slice(0, -1).join('') : text + key,
      typed.text ?? input.value,
    )
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }

  function focusEditor(control: HTMLElement) {
    if (control.contains(document.activeElement)) {
      return
    }

    control.focus({ preventScroll: true })

    if ((control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement)
      && ['text', 'search', 'tel', 'url', 'password', 'textarea'].includes(control.type)) {
      control.setSelectionRange(control.value.length, control.value.length)
    }
  }

  // Focus once per edit, not once per rendered row or on same-key data refreshes.
  watch(cellEdit, async ([first]) => {
    const typed = typedAhead

    if (!first || !typed || waitingForEditor) {
      return
    }

    await nextTick()

    if (typedAhead !== typed || waitingForEditor) {
      return
    }

    const control = findEditor(String(typed.rowKey), typed.field)
    if (!control) {
      const index = getRowLineIndex(first.row)
      const column = visibleColumns.value.findIndex(item => item.field === typed.field)
      if (index >= 0 && column >= 0) {
        waitingForEditor = true
        virtualScrollEl.value?.scrollTo?.(index)
        virtualScrollEl.value?.scrollToColumn?.(column)
        virtualScrollEl.value?.triggerScrollEvent?.()
      }

      return
    }

    if (store.rowSaveError.value) {
      control.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      revealBelowPinned(control)
    }

    void openEditor(control, typed)
  }, { flush: 'post' })

  /**
   * `scrollIntoView` ignores the pinned group rows: scroll on until `el` is below them. That scroll may pin another
   * level, so it is checked once more on the next frame
   */
  function revealBelowPinned(el: HTMLElement, recheck = true) {
    // (by class: the Table's `data-slot` replaces the one of a VirtualScrollerVertical)
    const scroller = el.closest<HTMLElement>('.virtual-scroll')
    const pinned = Array.from(
      scroller?.querySelectorAll<HTMLElement>(':scope > [data-slot="content"] > [data-sticky-active]') ?? [],
    )

    if (!scroller || !pinned.length || pinned.some(row => row.contains(el))) {
      return
    }

    const bottom = Math.max(...pinned.map(row => row.getBoundingClientRect().bottom))
    const overlap = bottom - el.getBoundingClientRect().top

    if (overlap > 0) {
      scroller.scrollTop -= overlap
    }

    if (recheck) {
      requestAnimationFrame(() => el.isConnected && revealBelowPinned(el, false))
    }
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
    revealEditor()

    if (editorFocus && !editorFocus.control.isConnected && document.activeElement === document.body) {
      restoreEditFocus()
    }
  }, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'data-key', 'data-field', 'data-editable'],
  })

  watch([tableEl, selectedCell, isCardView, isRowEditMode], updateTabStop, { flush: 'post' })
  watch(store.rowSaveError, error => {
    if (error) {
      restoreEditFocus()
    }
  }, { flush: 'post' })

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
    } else if (previous) {
      editorFocus = undefined
      if (selectedCell.value && !leavingGrid) {
        void revealSelection()
      }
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
      }
    }

    const editedRow = store.editingRow.value ?? cellEdit.value[0]?.row
    if (editedRow && !store.rowEditConfig.value?.isDraft?.(editedRow)) {
      const current = rows.value.find(row => row[rowKey.value] === editedRow[rowKey.value])
      if (current && toRaw(current) !== toRaw(editedRow)) {
        store.rebaseCellEdit(current)
      } else if (!current && !store.isCellEditModified.value && !store.isSavingRow.value) {
        store.cancelCellEdit()
      }
    }
  }, { flush: 'sync' })

  // Focused cell
  useEventListener(tableEl, 'focusin', (ev: FocusEvent) => {
    const el = ev.target

    if (!(el instanceof HTMLElement) || el.closest('[data-slot="detail"]')) {
      return
    }

    const cell = el.closest<HTMLElement>('.td[data-editable]')

    if (!cell) {
      return
    }

    if (cell.dataset.editing && cell.dataset.key !== undefined && cell.dataset.field !== undefined) {
      editorFocus = { rowKey: cell.dataset.key, field: cell.dataset.field, control: el }
    }
    if (isCardView.value || isRowEditMode()) {
      return
    }

    const row = rows.value.find(row => String(row[rowKey.value]) === cell.dataset.key)

    if (row && (selectedCell.value?.rowKey !== row[rowKey.value] || selectedCell.value?.field !== cell.dataset.field)) {
      selectedCell.value = { rowKey: row[rowKey.value], field: cell.dataset.field! }
    }
  })

  // Starting an edit
  // The cell keeps the focus until its editor is there
  function handleKeyAhead(ev: KeyboardEvent, typed: TypedAhead) {
    const isModified = ev.ctrlKey || ev.metaKey

    if (ev.key === 'Escape') {
      store.cancelCellEdit()
    } else if (ev.key === 'Enter' || (!isModified && (ev.key === 'Tab' || ev.key === 'Backspace' || ev.key.length === 1))) {
      typed.keys.push(ev)
      store.hasTypedAhead.value = true
    } else {
      return
    }

    ev.preventDefault()
    ev.stopPropagation()
  }

  function handleQueuedCellKey(ev: KeyboardEvent, cell: HTMLElement) {
    const row = rows.value.find(item => String(item[rowKey.value]) === cell.dataset.key)
    const field = cell.dataset.field
    if (!row || !field) {
      return
    }

    const key = row[rowKey.value]
    const isModified = ev.ctrlKey || ev.metaKey

    if (ev.key === 'Escape') {
      if (queuedCellKeys?.rowKey === key && queuedCellKeys?.field === field) {
        queuedCellKeys = undefined
      }
      ev.preventDefault()
      ev.stopPropagation()

      return
    }

    if (ev.key === 'Enter' || ev.key === 'F2'
      || (!isModified && (ev.key === 'Tab' || ev.key === 'Backspace' || ev.key.length === 1))) {
      if (!queuedCellKeys || queuedCellKeys.rowKey !== key || queuedCellKeys.field !== field) {
        queuedCellKeys = { rowKey: key, field, keys: [] }
      }
      queuedCellKeys.keys.push(ev)
      ev.preventDefault()
      ev.stopPropagation()
    }
  }

  function replayQueuedCellKeys(queued: QueuedCellKeys) {
    if (isCardView.value || isRowEditMode() || store.rowSaveError.value) {
      return
    }
    if (selectedCell.value?.rowKey !== queued.rowKey || selectedCell.value?.field !== queued.field) {
      return
    }

    const cell = findCell(queued)
    if (!cell) {
      return
    }

    for (const key of queued.keys) {
      cell.dispatchEvent(new KeyboardEvent('keydown', {
        key: key.key,
        code: key.code,
        shiftKey: key.shiftKey,
        ctrlKey: key.ctrlKey,
        metaKey: key.metaKey,
        altKey: key.altKey,
        bubbles: true,
        cancelable: true,
      }))
    }
  }

  function startEditing(row: IItem, column: TableColumn, text?: string) {
    if (!tableIsCellEditable(row, column) || isTableBooleanCheckbox(column)) {
      return false
    }

    if (!store.startCellEdit(row, column)) {
      return false
    }

    if (text !== undefined && typedAhead) {
      typedAhead.text = text
      store.hasTypedAhead.value = true
    }

    return true
  }

  // Group rows (treegrid while grouped): their label cell is an arrow-key stop between the rows
  function findGroupLabel(id: string) {
    return Array.from(tableEl.value?.querySelectorAll<HTMLElement>('[data-slot="group-label"][data-group-id]') ?? [])
      .find(el => el.dataset.groupId === id)
  }

  async function focusGroup(id: string) {
    selectedCell.value = undefined
    pendingFocus = false

    if (!findGroupLabel(id)) {
      const line = bodyItems.value.findIndex(item => getItemGroup(item)?.id === id)

      if (line < 0) {
        return
      }

      virtualScrollEl.value?.scrollTo?.(line)
      virtualScrollEl.value?.triggerScrollEvent?.()
      await nextTick()
    }

    const el = findGroupLabel(id)
    if (el) {
      el.focus({ preventScroll: true })
      el.scrollIntoView({ block: 'nearest' })
      revealBelowPinned(el)
    }
  }

  /** The row's first cell that can be edited, selected (and focused) as the arrow keys would */
  function selectFirstCell(row: IItem) {
    const column = visibleColumns.value.find(column => tableIsCellEditable(row, column))

    if (column) {
      selectedCell.value = { rowKey: row[rowKey.value], field: column.field }
    }

    return !!column
  }

  /** The body item `step` lines from `line`, past server grouping's `more` lines (not arrow-key stops) */
  function itemNextTo(line: number, step: -1 | 1) {
    let index = line + step

    while (bodyItems.value[index] && getItemMore(bodyItems.value[index])) {
      index += step
    }

    return bodyItems.value[index]
  }

  /** ↑ / ↓ from the line `line`: onto the group row or the row next to it */
  function moveFromLine(line: number, step: -1 | 1) {
    const item = itemNextTo(line, step)

    if (!item) {
      return false
    }

    const group = getItemGroup(item)

    if (group) {
      void focusGroup(group.id)

      return true
    }

    return selectFirstCell(item as IItem)
  }

  function handleGroupKey(ev: KeyboardEvent, id: string) {
    const group = groupLines.value?.groups.find(group => group.id === id)

    if (!group) {
      return false
    }

    const line = bodyItems.value.findIndex(item => getItemGroup(item)?.id === id)
    const isOpen = isGroupExpanded(group)

    if (ev.key === 'ArrowRight' && !isOpen) {
      toggleGroup(group, true)
    } else if (ev.key === 'ArrowLeft') {
      if (isOpen) {
        toggleGroup(group, false)
      } else if (group.parentId) {
        void focusGroup(group.parentId)
      }
    } else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      moveFromLine(line, ev.key === 'ArrowDown' ? 1 : -1)
    } else if (ev.key === ' ' && ev.shiftKey) {
      void selectGroup(group, getGroupSelection(group) !== 'all')
    } else if (ev.key === 'Enter' || ev.key === ' ') {
      toggleGroup(group)
    } else if (ev.key !== 'ArrowRight') {
      return false
    }

    return true
  }

  // Keyboard navigation
  function moveSelection(ev: KeyboardEvent, rowIndex: number, columnIndex: number) {
    const destination = tableEditMoveCell({
      rows: store.navigableRows.value,
      columns: visibleColumns.value,
      rowIndex,
      columnIndex,
      key: ev.key,
      shiftKey: ev.shiftKey,
      edge: ev.ctrlKey || ev.metaKey,
      isCardView: isCardView.value,
    })
    const editing = cellEdit.value.length > 0
    const leaving = !destination && ev.key === 'Tab'

    if (leaving && !editing) {
      return false
    }

    if (editing) {
      leavingGrid = leaving
      if (!store.commitCell()) {
        leavingGrid = false

        return
      }
    }

    if (destination) {
      selectedCell.value = { rowKey: destination.row[rowKey.value], field: destination.column.field }
    } else if (leaving) {
      const table = tableEl.value
      const direction = ev.shiftKey ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING
      const stops = Array.from(document.querySelectorAll<HTMLElement>(
        'a[href], button, input, select, textarea, [tabindex], [contenteditable="true"]',
      )).filter(el => table && !table.contains(el) && !el.contains(table)
        && (table.compareDocumentPosition(el) & direction)
        && el.tabIndex >= 0 && !el.matches(':disabled') && el.checkVisibility())
      const next = ev.shiftKey ? stops.at(-1) : stops[0]
      next?.focus()
    }

    return true
  }

  /** Commits the edit without taking the focus back from where a press moved it */
  function leaveCell() {
    leavingGrid = true
    if (!store.commitCell()) {
      leavingGrid = false
    }
  }

  // Editable cells handle their own transition. A click elsewhere commits without
  // reclaiming focus from the destination. A picker, or an editor's drawer, can render outside the grid.
  useEventListener(document, 'click', (ev: MouseEvent) => {
    const target = ev.target
    const table = tableEl.value
    if (!table || !cellEdit.value.length || isRowEditMode() || isCardView.value
      || !(target instanceof Element)) {
      return
    }

    const popup = target.closest('.floating-element, [popover], .drawer')
    if (popup && !popup.contains(table)) {
      return
    }

    if (table.contains(target) && target.closest('.active-edit-cell, .td[data-editable], [data-slot="edit-error"]')) {
      if (typedAhead) {
        typedAhead.isLeft = false
      }

      return
    }

    queuedCellKeys = undefined

    if (typedAhead && store.hasTypedAhead.value) {
      typedAhead.isLeft = true
    } else {
      leaveCell()
    }
  }, { capture: true })

  function handleKeydown(ev: KeyboardEvent, allowPopupTab = false) {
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
    const isRowEdit = isRowEditMode()

    // A group row's label cell
    if (enabled && isGrouped.value && target.matches('[data-slot="group-label"][data-group-id]')) {
      if (!ev.ctrlKey && !ev.metaKey && handleGroupKey(ev, target.dataset.groupId!)) {
        ev.preventDefault()
        ev.stopPropagation()
      }

      return
    }

    if (!enabled || isRowEdit || !selectedCell.value) {
      return
    }

    if (editing) {
      const editor = target.closest('.active-edit-cell')

      if (!editor) {
        if (typedAhead) {
          if (target === findCell(typedAhead)) {
            handleKeyAhead(ev, typedAhead)
          } else if (target.matches('.td[data-editable][data-key][data-field]')) {
            handleQueuedCellKey(ev, target)
          }
        }

        return
      }

      // Let open pickers handle their keys.
      if (tableIsEditorPopupOpen(target) && !allowPopupTab) {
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
      store.commitCell()
    } else if ((editing && ev.key === 'Enter') || ev.key === 'Tab'
      || (!editing && (ev.key.startsWith('Arrow') || ev.key === 'Home' || ev.key === 'End'))) {
      if ((ev.ctrlKey || ev.metaKey) && (editing || ev.key === 'Tab')) {
        return
      }

      // While grouped, ↑ / ↓ stop on the group row next to the row, and ← from its first cell goes to its group row
      if (!editing && isGrouped.value && !ev.shiftKey && !ev.ctrlKey && !ev.metaKey) {
        const line = getRowLineIndex(row)
        const neighbour = ev.key === 'ArrowDown' || ev.key === 'ArrowUp'
          ? itemNextTo(line, ev.key === 'ArrowDown' ? 1 : -1)
          : undefined
        const neighbourGroup = neighbour && getItemGroup(neighbour)
        const isFirstCell = ev.key === 'ArrowLeft'
          && !visibleColumns.value.slice(0, columnIndex).some(col => tableIsCellEditable(row, col))
        const ownGroup = isFirstCell
          ? groupLines.value?.groups.findLast(group => group.rows.includes(row))
          : undefined

        if (neighbourGroup || ownGroup) {
          void focusGroup((neighbourGroup || ownGroup)!.id)
          ev.preventDefault()
          ev.stopPropagation()

          return
        }
      }

      if (!moveSelection(ev, rowIndex, columnIndex)) {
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
  }

  useEventListener(tableEl, 'keydown', handleKeydown)
  useEventListener(tableEl, 'keydown', (ev: KeyboardEvent) => {
    const target = ev.target
    if (ev.key === 'Tab' && !isRowEditMode() && target instanceof HTMLElement
      && target.closest('.active-edit-cell') && tableIsEditorPopupOpen(target)) {
      handleKeydown(ev, true)
    }
  }, { capture: true })

  useEventListener(tableEl, 'paste', (ev: ClipboardEvent) => {
    const selected = selectedCell.value
    if (!selected || isRowEditMode() || isCardView.value || cellEdit.value.length || ev.target !== findSelectedCell()) {
      return
    }

    const text = ev.clipboardData?.getData('text/plain')
    const row = store.navigableRows.value.find(row => row[rowKey.value] === selected.rowKey)
    const column = visibleColumns.value.find(column => column.field === selected.field)
    if (text && !/[\r\n\t]/.test(text) && row && column && startEditing(row, column, text)) {
      ev.preventDefault()
    }
  })
}
