import { mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import { expect, it, onTestFinished, vi } from 'vitest'

import { TableColumn } from '../models/table-column.model'
import { useTableStore } from '../stores/table.store'
import TableHeaderCell from './TableHeaderCell.vue'

const getPage = (...ids: number[]) => ids.map(id => ({ id, locked: id === 3 }))

async function mountHeader(selection: unknown[], emitKey: boolean) {
  let store!: ReturnType<typeof useTableStore>
  const onSelectAll = vi.fn()
  const column = new TableColumn({ field: '_selectable', isHelperCol: true } as any)
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      store = useTableStore({
        tableProps: {
          rows: getPage(1, 2, 3),
          rowKey: 'id',
          selection,
          selectionConfig: { enabled: true, multi: true, emitKey, onSelectAll, disabled: (row: IItem) => row.locked },
        } as any,
      })

      return () => h(TableHeaderCell, { column })
    },
  }))
  onTestFinished(() => wrapper.unmount())

  return { store, onSelectAll, checkbox: wrapper.get('[role="checkbox"], input[type="checkbox"]') }
}

const getState = (checkbox: { attributes: (name: string) => string | undefined }) => checkbox.attributes('aria-checked')

it('selects and clears the loaded page only: other pages and disabled rows keep their selection', async () => {
  // Row 9 is on another page, row 3 is disabled
  const { store, onSelectAll, checkbox } = await mountHeader([9, 3], true)

  await checkbox.trigger('click')
  expect(store.selection.value).toEqual([9, 3, 1, 2])
  expect(onSelectAll).toHaveBeenLastCalledWith([1, 2])
  expect(getState(checkbox)).toBe('true')

  await checkbox.trigger('click')
  expect(store.selection.value).toEqual([9, 3])
  expect(onSelectAll).toHaveBeenLastCalledWith([])
})

it('keeps the rows selected on another page as rows, and shows only the loaded ones as selected', async () => {
  const other = { id: 9, locked: false }
  const { store, checkbox } = await mountHeader([other], false)

  expect(getState(checkbox)).toBe('false')
  await checkbox.trigger('click')
  expect(store.selection.value).toEqual([other, ...getPage(1, 2)])

  store.rows.value = getPage(4, 5)
  await nextTick()
  expect(getState(checkbox)).toBe('false')
  await checkbox.trigger('click')
  expect((store.selection.value as IItem[]).map(row => row.id)).toEqual([9, 1, 2, 4, 5])
})
