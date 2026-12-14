import { mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent } from 'vue'
import { describe, expect, it, vi } from 'vitest'

import type { ITableProps } from '../types/table-props.type'
import { useTableStore } from './table.store'

const rows = [1, 2, 3, 4].map(id => ({ id, locked: id === 3 }))

async function setupStore(tableProps: ITableProps<any>) {
  let store!: ReturnType<typeof useTableStore>
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      store = useTableStore({ tableProps: { rows, rowKey: 'id', ...tableProps } })

      return () => null
    },
  }))

  return { store, wrapper }
}

describe('table selectRows', () => {
  it('asks an async onSelect per row, skips disabled and vetoed rows and changes the selection once', async () => {
    const onSelect = vi.fn(async ({ row }: { row: IItem }) => {
      await Promise.resolve()

      return row.id === 4 ? false : undefined
    })
    const { store, wrapper } = await setupStore({
      selection: [{ id: 1, locked: false }],
      selectionConfig: { enabled: true, multi: true, onSelect, disabled: row => row.locked },
    })
    const writes = vi.fn()
    watch(store.selection, writes)

    await store.selectRows(rows, true)
    await nextTick()

    // Row 1 is selected already, row 3 is disabled: only rows 2 and 4 are asked
    expect(onSelect.mock.calls.map(([payload]) => payload.row.id)).toEqual([2, 4])
    expect(store.selection.value).toEqual([{ id: 1, locked: false }, rows[1]])
    expect(writes).toHaveBeenCalledOnce()

    await store.selectRows(rows, false)
    expect(store.selection.value).toEqual([])

    wrapper.unmount()
  })

  it('clears rows whose keys the selection holds as strings', async () => {
    const { store, wrapper } = await setupStore({
      selection: ['1', '2'],
      selectionConfig: { enabled: true, multi: true, emitKey: true },
    })

    expect(store.isRowSelected(rows[0]!)).toBe(true)
    await store.selectRows(rows, false)
    expect(store.selection.value).toEqual([])

    wrapper.unmount()
  })

  it('does not add a row twice when another action selected it during onSelect', async () => {
    let store!: ReturnType<typeof useTableStore>
    const setup = await setupStore({
      selection: [],
      selectionConfig: {
        enabled: true,
        multi: true,
        emitKey: true,
        onSelect: async ({ row }) => {
          if (row.id === 2) {
            store.selection.value = [1]
          }
        },
      },
    })
    store = setup.store

    await store.selectRows([rows[0]!, rows[1]!], true)
    expect(store.selection.value).toEqual([1, 2])

    setup.wrapper.unmount()
  })

  it('shows a running range over the selection until it is dropped', async () => {
    const { store, wrapper } = await setupStore({
      selection: [2],
      selectionConfig: { enabled: true, multi: true, emitKey: true, disabled: row => row.locked },
    })

    store.selectionDraft.value = { keys: new Set(['1', '2', '3']), selected: false }
    expect(rows.map(row => store.isRowSelected(row))).toEqual([false, false, false, false])

    store.selectionDraft.value = { keys: new Set(['1', '3']), selected: true }
    expect(rows.map(row => store.isRowSelected(row))).toEqual([true, true, false, false])

    store.selectionDraft.value = undefined
    expect(rows.map(row => store.isRowSelected(row))).toEqual([false, true, false, false])

    await store.selectRows([rows[0]!], true)
    expect(store.selection.value).toEqual([2, 1])

    wrapper.unmount()
  })
})
