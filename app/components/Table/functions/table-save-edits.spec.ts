import { describe, expect, it, vi } from 'vitest'

import { TableColumn } from '../models/table-column.model'
import { tableSaveEdits } from './table-save-edits'

describe('table edit transactions', () => {
  const role = new TableColumn({ field: 'role' })
  const name = new TableColumn({ field: 'name' })

  it('rejects a conflict before sending the draft', async () => {
    const row = { role: 'Remote' }
    const onSave = vi.fn()

    await expect(tableSaveEdits({
      row,
      original: { role: 'Original' },
      edits: [{ row, column: role, value: 'Mine' }],
      config: { onSave },
      resolveRow: () => row,
      message: 'Conflict',
    })).rejects.toThrow('Conflict')
    expect(onSave).not.toHaveBeenCalled()
  })

  it('does not partially merge a full-row response if a sent field changed in flight', async () => {
    const row = { role: 'Original', name: 'Amina' }
    let current = row
    const save = tableSaveEdits({
      row,
      original: { ...row },
      edits: [{ row, column: role, value: 'Mine' }, { row, column: name, value: 'Edited' }],
      config: { onSave: async ({ row }) => row },
      resolveRow: () => current,
      message: 'Conflict',
    })
    current = { ...row, role: 'Remote' }
    await expect(save).rejects.toThrow('Conflict')
    expect(current).toEqual({ role: 'Remote', name: 'Amina' })
  })

  it('keeps a refreshed sibling and accepts the normalized value from a cell save', async () => {
    const row = { profile: { name: 'Amina', role: 'Original' } }
    const column = new TableColumn({
      field: 'profile.role',
      editComponent: {
        onSave: async draft => ({
          profile: { ...draft.profile, role: draft.profile.role.trim() },
        }),
      },
    })
    let current = row
    const save = tableSaveEdits({
      row,
      original: row,
      edits: [{ row, column, value: ' Lead ' }],
      resolveRow: () => current,
      message: 'Conflict',
    })
    current = { profile: { ...row.profile, name: 'Changed' } }
    await save
    expect(current.profile).toEqual({ name: 'Changed', role: 'Lead' })
    expect(row.profile.role).toBe('Original')
  })

  it.each([
    {
      field: 'profile.name',
      original: {},
      refreshed: { profile: { role: 'Remote' } },
      expected: { profile: { name: 'Mine', role: 'Remote' } },
    },
    {
      field: 'people[0].name',
      original: { people: [{ name: 'Before' }] },
      refreshed: { people: [{ name: 'Before', role: 'Remote' }, { name: 'Sibling' }] },
      expected: { people: [{ name: 'Mine', role: 'Remote' }, { name: 'Sibling' }] },
    },
  ])('reconciles $field without dropping a refreshed sibling', async ({ field, original, refreshed, expected }) => {
    const onSaved = vi.fn()
    const column = new TableColumn({ field, editComponent: { onSave: async row => row, onSaved } })
    await tableSaveEdits({
      row: original,
      original,
      edits: [{ row: original, column, value: 'Mine' }],
      resolveRow: () => refreshed,
      message: 'Conflict',
    })
    expect(refreshed).toEqual(expected)
    expect(onSaved).toHaveBeenCalledWith(refreshed, column)
  })

  it('rejects an incompatible parent without applying other fields', async () => {
    const row = { role: 'Before' }
    const current = { ...row, profile: 'Remote' }
    const column = new TableColumn({ field: 'profile.name' })
    await expect(tableSaveEdits({
      row,
      original: row,
      edits: [{ row, column, value: 'Mine' }, { row, column: role, value: 'Lead' }],
      resolveRow: () => current,
      message: 'Conflict',
    })).rejects.toThrow('Conflict')
    expect(current).toEqual({ role: 'Before', profile: 'Remote' })
  })
})
