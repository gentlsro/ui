// Utils
import { klona } from 'klona/full'

// Types
import type { ITableRowEdit } from '../types/table-row-edit.type'

// Models
import type { TableColumn } from '../models/table-column.model'

// Functions
import { tableSaveEdits } from '../functions/table-save-edits'
import { tableIsCellEditable } from '../functions/table-is-cell-editable'

export type TableCellEdit = {
  row: IItem
  column: TableColumn
  value: unknown
}

type CellSave = TableCellEdit & {
  key: unknown
  original: IItem
  error?: string
  destination?: EditingContext['selectedCell']['value']
}

type EditingContext = {
  rows: Ref<IItem[]>
  rowKey: Ref<string>
  selectedCell: Ref<{ rowKey: unknown, field: string } | undefined>
  tableEl: Ref<HTMLElement | undefined>
}

export function useTableCellEditing(rowEdit: Ref<ITableRowEdit | undefined>, context: EditingContext) {
  const { rows, rowKey, selectedCell, tableEl } = context
  const { t } = useI18n()

  // Editing state
  const cellEdit = shallowRef<TableCellEdit[]>([])
  const cellEditMode = shallowRef<'cell' | 'row'>('cell')
  const editingRow = shallowRef<IItem>()
  const rowOriginal = shallowRef<IItem>()
  const isSavingRow = ref(false)
  const saveError = ref<string>()
  const blockedEdit = computed(() => cellEdit.value.some(({ row, column, value }) =>
    !tableIsCellEditable(row, column) && !isEqual(value, get(rowOriginal.value, column.field)),
  ))
  const rowSaveError = computed(() => blockedEdit.value ? t('table.editReadOnly') : saveError.value)

  function errorMessage(error: unknown) {
    const message = error instanceof Error ? error.message : String(error ?? '')

    return message.trim() || t('table.editFailed')
  }

  const pending = shallowRef<CellSave[]>([])
  const failedCellSaves = shallowRef<CellSave[]>([])
  const hasPendingSaves = computed(() => pending.value.length > 0)

  const missingEditRow = computed(() => {
    const row = editingRow.value ?? cellEdit.value[0]?.row

    return !!row && !rowEdit.value?.isDraft?.(row)
      && !rows.value.some(item => item[rowKey.value] === row[rowKey.value])
  })

  function pendingCell(row: IItem, field: string) {
    return pending.value.findLast(job => job.key === row[rowKey.value] && job.column.field === field)
  }

  // Draft values
  const {
    model: cellEditValue,
    isModified: isCellEditModified,
    reset: resetCellEditValue,
    syncFromOrigin: loadCellEditValue,
  } = useRefReset<unknown[]>(
    () => cellEdit.value.map(({ row, column }) => get(rowOriginal.value ?? row, column.field)),
    { autoSyncFromOrigin: false },
  )

  const isEditingCell = computed(() => !!editingRow.value || cellEdit.value.length > 0)

  function getCellEdit(row: IItem, field: string) {
    return cellEdit.value.find(edit => edit.row === row && edit.column.field === field)
  }

  function updateCellEditValue(
    row: IItem,
    field: string,
    value: TableCellEdit['value'],
  ) {
    const edit = getCellEdit(row, field)

    if (edit && !isSavingRow.value && tableIsCellEditable(row, edit.column)) {
      saveError.value = undefined
      edit.value = value
    }
  }

  // Starting an edit
  function isEditingRow(row: IItem) {
    return editingRow.value === row || cellEdit.value.some(edit => edit.row === row)
  }

  function startRowEdit(row: IItem, columns: TableColumn[]) {
    return startCellEdit(row, columns, 'row')
  }

  function startCellEdit(
    row: IItem,
    columns: TableColumn | TableColumn[],
    mode: 'cell' | 'row' = 'cell',
  ) {
    // A full-row draft must be saved or cancelled before another edit can start.
    const hasRowEdit = (isEditingCell.value && (cellEditMode.value === 'row' || mode === 'row'))
      || (mode === 'row' && hasPendingSaves.value)

    if (isSavingRow.value || hasRowEdit || (isEditingCell.value && isCellEditModified.value)) {
      return false
    }

    cellEditMode.value = mode
    editingRow.value = mode === 'row' ? row : undefined
    rowOriginal.value = klona(row)
    saveError.value = undefined
    const fields = new Set<string>()

    cellEdit.value = (Array.isArray(columns) ? columns : [columns])
      .filter(column => {
        if (!tableIsCellEditable(row, column) || fields.has(column.field)) {
          return false
        }

        fields.add(column.field)

        return true
      })
      .map((column, index) => createEdit(row, column, index))

    for (const edit of cellEdit.value) {
      const queued = pendingCell(row, edit.column.field)
      if (queued) {
        set(rowOriginal.value, edit.column.field, klona(queued.value))
      }
    }
    loadCellEditValue()
    if (mode === 'cell' && cellEdit.value.length === 1) {
      const edit = cellEdit.value[0]!
      const retry = failedCellSaves.value.find(item => item.key === row[rowKey.value] && item.column.field === edit.column.field)
      if (retry) {
        discardCellDraft(retry)
        rowOriginal.value = retry.original
        loadCellEditValue()
        edit.value = retry.value
        saveError.value = retry.error
      }
    }

    return mode === 'row' || cellEdit.value.length > 0
  }

  function createEdit(row: IItem, column: TableColumn, index: number): TableCellEdit {
    return {
      row,
      column,
      get value() {
        return cellEditValue.value[index]
      },
      set value(value: unknown) {
        cellEditValue.value[index] = value
      },
    }
  }

  function rebaseCellEdit(row: IItem) {
    if (editingRow.value) {
      editingRow.value = row
    }

    cellEdit.value = cellEdit.value.map((edit, index) => createEdit(row, edit.column, index))
  }

  // Cleanup and cancellation
  function clearEdit() {
    cellEdit.value = []
    cellEditMode.value = 'cell'
    editingRow.value = undefined
    rowOriginal.value = undefined
    saveError.value = undefined
    loadCellEditValue()
  }

  function cancelCellEdit() {
    if (isSavingRow.value) {
      return false
    }

    const row = editingRow.value
    clearEdit()

    if (row) {
      rowEdit.value?.onCancel?.(row)
    }

    return true
  }

  // A response can arrive between page loads. Wait for a live target without
  // dispatching the write twice or applying it to the old, detached object.
  const disposed = ref(false)
  onScopeDispose(() => {
    disposed.value = true
  })

  async function liveRow(key: unknown) {
    const find = () => rows.value.find(item => item[rowKey.value] === key)
    while (!disposed.value) {
      const row = find()
      if (row) {
        return row
      }
      await until(() => disposed.value || !!find()).toBe(true)
    }

    throw new Error(t('table.hiddenDraft'))
  }

  function getDraftRow(job: CellSave) {
    return rows.value.find(row => row[rowKey.value] === job.key)
  }

  function restoreCellDraft(job: CellSave) {
    const row = getDraftRow(job)
    if (!row || isEditingCell.value || !startCellEdit(row, job.column)) {
      return
    }

    selectedCell.value = { rowKey: job.key, field: job.column.field }
  }

  function discardCellDraft(job: CellSave) {
    failedCellSaves.value = failedCellSaves.value.filter(item => item !== job)
  }

  // Serialize writes per row so the next callback sees the previous committed fields.
  // Independent rows can save concurrently, and the active editor stays independent.
  async function drainRow(key: unknown) {
    let job = pending.value.find(item => item.key === key)
    while (job) {
      const saving = job
      const resolveRow = () => liveRow(key)
      let committed: IItem | undefined
      try {
        const row = getDraftRow(job) ?? await resolveRow()
        if (!tableIsCellEditable(row, job.column)) {
          throw new Error(t('table.editReadOnly'))
        }
        committed = await tableSaveEdits({
          row,
          original: job.original,
          edits: [job],
          resolveRow,
          message: t('table.editConflict'),
        })
      } catch (error) {
        job.error = errorMessage(error)
        await nextTick()
      }

      pending.value = pending.value.filter(item => item !== saving)
      const field = job.column.field
      const next = pending.value.find(item => item.key === key && item.column.field === field)
      const active = cellEdit.value.find(edit => edit.row[rowKey.value] === key && edit.column.field === field)
      // A newer edit of the same field supersedes this one, even if this save failed.
      const baseline = committed ?? job.original
      if (next) {
        next.original = klona(baseline)
      } else if (active && rowOriginal.value) {
        const draft = active.value
        set(rowOriginal.value, field, klona(get(baseline, field)))
        loadCellEditValue()
        if (!committed || !isEqual(draft, job.value)) {
          active.value = draft
        }
        saveError.value = job.error
      } else if (!committed) {
        failedCellSaves.value = [...failedCellSaves.value, job]
        const destination = job.destination
        const focus = document.activeElement
        if (destination && destination === selectedCell.value && focus instanceof HTMLElement
          && tableEl.value?.contains(focus) && focus.matches('.td[data-editable]')
          && focus.dataset.key === String(destination.rowKey) && focus.dataset.field === destination.field) {
          restoreCellDraft(job)
        }
      }
      job = pending.value.find(item => item.key === key)
    }
  }

  // Desktop cell navigation hands off a detached draft before moving focus.
  function commitCell() {
    const edit = cellEdit.value[0]
    const original = rowOriginal.value
    if (!edit || !original || blockedEdit.value || missingEditRow.value || isSavingRow.value || cellEditMode.value !== 'cell') {
      return false
    }

    const key = edit.row[rowKey.value]
    const job: CellSave = { ...edit, value: klona(edit.value), original, key }
    const changed = !isEqual(job.value, get(original, edit.column.field))
    clearEdit()
    if (changed) {
      // A late rejection must not move focus after the user has navigated again.
      void nextTick(() => {
        job.destination = selectedCell.value
      })
      const running = pending.value.some(item => item.key === key)
      pending.value = [...pending.value, job]
      if (!running) {
        void drainRow(key)
      }
    }

    return true
  }

  // Keys typed ahead of the edited cell's editor (its code may still load). The edit has their text once the editor
  // has read them, so what would end the edit from another cell waits for that
  const hasTypedAhead = ref(false)

  async function whenTypedAheadRead() {
    if (hasTypedAhead.value) {
      await until(() => disposed.value || !hasTypedAhead.value).toBe(true)
    }
  }

  async function saveCellEditValue() {
    const row = editingRow.value ?? cellEdit.value[0]?.row
    const original = rowOriginal.value
    const config = cellEditMode.value === 'row' ? rowEdit.value : undefined

    if (isSavingRow.value) {
      return false
    }
    if (!row || !original) {
      return true
    }

    const key = row[rowKey.value]
    const isNew = !!config?.isDraft?.(row)
    const resolveRow = () => isNew ? row : liveRow(key)
    isSavingRow.value = true
    saveError.value = undefined
    try {
      // Card view can take over while desktop writes are still queued.
      const ready = () => disposed.value || !pending.value.some(job => job.key === key)
      if (!ready()) {
        await until(ready).toBe(true)
      }
      const current = await resolveRow()
      const edits = cellEdit.value.filter(edit => !isEqual(edit.value, get(original, edit.column.field)))
      if (!edits.length && !isNew) {
        return true
      }
      if (edits.some(edit => !tableIsCellEditable(current, edit.column))) {
        throw new Error(t('table.editReadOnly'))
      }
      const committed = await tableSaveEdits({
        row: current,
        original,
        edits,
        config,
        message: t('table.editConflict'),
        resolveRow,
      })
      rowOriginal.value = klona(committed)
      loadCellEditValue()
    } catch (error) {
      saveError.value = errorMessage(error)

      return false
    } finally {
      isSavingRow.value = false
    }

    return true
  }

  async function finishCellEdit() {
    const config = cellEditMode.value === 'row' ? rowEdit.value : undefined
    const needsSave = isCellEditModified.value || !!(editingRow.value && config?.isDraft?.(editingRow.value))
    const saved = await saveCellEditValue()
    if (saved) {
      const row = editingRow.value
      clearEdit()
      if (row && needsSave) {
        config?.onSaved?.(row)
      }
    }

    return saved
  }

  return {
    cellEdit,
    cellEditMode,
    editingRow,
    isSavingRow,
    rowSaveError,
    cellEditValue,
    isEditingCell,
    isCellEditModified,
    getCellEdit,
    updateCellEditValue,
    isEditingRow,
    startRowEdit,
    finishCellEdit,
    startCellEdit,
    rebaseCellEdit,
    commitCell,
    hasTypedAhead,
    whenTypedAheadRead,
    pendingCell,
    hasPendingSaves,
    missingEditRow,
    blockedEdit,
    failedCellSaves,
    restoreCellDraft,
    discardCellDraft,
    getDraftRow,
    loadCellEditValue,
    resetCellEditValue,
    saveCellEditValue,
    cancelCellEdit,
  }
}
