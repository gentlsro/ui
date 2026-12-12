import { klona } from 'klona/full'
import type { TableCellEdit } from '../composables/useTableCellEditing'
import type { ITableRowEdit } from '../types/table-row-edit.type'

// Merge only fields returned with changes. Plain objects can have independently edited children.
function applySavedFields(row: IItem, snapshot: IItem, saved: IItem) {
  for (const [field, value] of Object.entries(saved)) {
    const previous = snapshot[field]
    const current = row[field]

    if (isEqual(value, previous)) {
      continue
    }

    if (isPlainObject(previous) && isPlainObject(current) && isPlainObject(value)) {
      applySavedFields(current, previous, value)
    } else if (isEqual(current, previous)) {
      row[field] = klona(value)
    }
  }
}

function checkConflict(row: IItem, original: IItem, { edits, message }: {
  edits: Pick<TableCellEdit, 'column' | 'value'>[]
  message: string
}) {
  for (const { column, value } of edits) {
    const current = get(row, column.field)
    if (!isEqual(current, get(original, column.field)) && !isEqual(current, value)) {
      throw new Error(message)
    }
  }
}

// Both save paths operate on snapshots. No callback gets the live row or a live editor.
export async function tableSaveEdits({ row, original, edits, config, resolveRow, message }: {
  message: string
  row: IItem
  original: IItem
  edits: TableCellEdit[]
  config?: ITableRowEdit
  resolveRow: () => IItem | Promise<IItem>
}) {
  checkConflict(row, original, { edits, message })
  const snapshot = klona(row)
  const draft = klona(snapshot)

  for (const edit of edits) {
    set(draft, edit.column.field, klona(edit.value))
  }

  let saved: IItem
  if (config) {
    saved = await config.onSave({
      row: draft,
      originalRow: klona(original),
      changedFields: edits.map(edit => edit.column.field),
    })
  } else {
    saved = klona(draft)
    for (const { column } of edits) {
      if (column.editComponent?.onSave) {
        const result = await column.editComponent.onSave(klona(saved), column, klona(original))
        Object.assign(saved, result)
      }
    }
  }

  const current = await resolveRow()
  checkConflict(current, snapshot, {
    edits: edits.map(({ column }) => ({ column, value: get(saved, column.field) })),
    message,
  })
  // A refreshed parent can have appeared since dispatch, or an array sibling
  // can have changed. Merge on a copy first so a conflict rejects the whole row.
  const merged = klona(current)
  applySavedFields(merged, snapshot, saved)
  for (const { column: { field } } of edits) {
    const value = get(saved, field)
    if (!isEqual(get(merged, field), value)) {
      const path = toPath(field)
      for (let i = 1; i < path.length; i++) {
        const parent = get(merged, path.slice(0, i))
        if (!isNil(parent) && !isPlainObject(parent) && !Array.isArray(parent)) {
          throw new Error(message)
        }
      }
      set(merged, field, klona(value))
      if (!isEqual(get(merged, field), value)) {
        throw new Error(message)
      }
    }
  }
  applySavedFields(current, current, merged)

  if (!config) {
    for (const { column } of edits) {
      const notify = column.editComponent?.onSaved
      if (notify) {
        // A consumer notification cannot turn an already committed save into a failed draft.
        void nextTick(() => notify(current, column))
      }
    }
  }

  return current
}
