import { mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, ref, shallowRef } from 'vue'
import { describe, expect, it, vi } from 'vitest'

import { TableColumn } from '../models/table-column.model'
import type { ITableRowEdit } from '../types/table-row-edit.type'
import { useTableCellEditing } from './useTableCellEditing'

async function setupEditing(config?: ITableRowEdit) {
  const rows = shallowRef([{ id: 1, name: 'Before', role: 'Original', locked: false }])
  const row = rows.value[0]!
  let editor!: ReturnType<typeof useTableCellEditing>
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      editor = useTableCellEditing(shallowRef(config), {
        rows,
        rowKey: ref('id'),
        selectedCell: ref(),
        tableEl: ref(),
      })

      return () => null
    },
  }))

  return { editor, rows, row, wrapper }
}

describe('table draft recovery', () => {
  it.each(['cell', 'row'] as const)('waits for a live row after a %s response, then detects conflicts', async mode => {
    const response = Promise.withResolvers<IItem>()
    const save = vi.fn(() => response.promise)
    const onSaved = vi.fn()
    const { editor, row, rows, wrapper } = await setupEditing({ onSave: save, onSaved })
    const column = new TableColumn({ field: 'name', editComponent: { onSave: save, onSaved } })
    editor.startCellEdit(row, column, mode)
    editor.updateCellEditValue(row, 'name', 'Local')
    const result = mode === 'row' ? editor.finishCellEdit() : editor.commitCell()
    await vi.waitFor(() => expect(save).toHaveBeenCalledOnce())
    rows.value = []
    response.resolve({ ...row, name: 'Local' })
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(editor.hasPendingSaves.value || editor.isSavingRow.value).toBe(true)
    expect(row.name).toBe('Before')
    const replacement = { ...row, name: 'Remote' }
    rows.value = [replacement]
    if (mode === 'row') {
      editor.rebaseCellEdit(replacement)
      expect(await result).toBe(false)
    } else {
      await vi.waitFor(() => expect(editor.failedCellSaves.value).toHaveLength(1))
      editor.restoreCellDraft(editor.failedCellSaves.value[0]!)
    }
    expect(editor.rowSaveError.value).toBeTruthy()
    expect(editor.getCellEdit(replacement, 'name')?.value).toBe('Local')
    expect(replacement.name).toBe('Remote')
    expect(onSaved).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('saves a card after the earlier desktop edit on that row', async () => {
    const { editor, row, wrapper } = await setupEditing()
    const response = Promise.withResolvers<IItem>()
    const name = new TableColumn({ field: 'name', editComponent: { onSave: () => response.promise } })
    const save = vi.fn(async (draft: IItem) => draft)
    const role = new TableColumn({ field: 'role', editComponent: { onSave: save } })
    editor.startCellEdit(row, name)
    editor.updateCellEditValue(row, 'name', 'Updated')
    editor.commitCell()
    editor.startCellEdit(row, role)
    editor.updateCellEditValue(row, 'role', 'Lead')
    const result = editor.finishCellEdit()
    await Promise.resolve()
    expect(save).not.toHaveBeenCalled()
    response.resolve({ ...row, name: 'Updated' })
    expect(await result).toBe(true)
    expect(save.mock.calls[0]?.[0]).toMatchObject({ name: 'Updated', role: 'Lead' })
    wrapper.unmount()
  })

  it('retains a draft if a row becomes read-only before dispatch', async () => {
    const { editor, row, rows, wrapper } = await setupEditing()
    const save = vi.fn()
    const column = new TableColumn({ field: 'role', noEdit: item => item.locked, editComponent: { onSave: save } })
    editor.startCellEdit(row, column)
    editor.updateCellEditValue(row, 'role', 'Lead')
    const replacement = { ...row, locked: true }
    rows.value = [replacement]
    editor.rebaseCellEdit(replacement)
    expect(editor.commitCell()).toBe(false)
    expect(await editor.finishCellEdit()).toBe(false)
    expect(save).not.toHaveBeenCalled()
    expect(editor.getCellEdit(replacement, 'role')?.value).toBe('Lead')
    wrapper.unmount()
  })
})
