import { mountSuspended } from '@nuxt/test-utils/runtime'
import { expect, it, onTestFinished, vi } from 'vitest'

import { tableSetColumnSort } from './functions/table-set-column-sort'
import Table from './Table.vue'
import { TableColumn } from './models/table-column.model'

it('keeps a default sort cleared on the next visit', async () => {
  const storageKey = 'table-saved-sort'
  onTestFinished(() => localStorage.removeItem(storageKey))

  async function visit() {
    const wrapper = await mountSuspended(Table, {
      attachTo: document.body,
      props: {
        rows: [{ id: 1, name: 'a' }],
        columns: [new TableColumn({ field: 'name', label: 'Name', sort: 'asc', sortOrder: 1 })],
        storageKey,
        modifiers: { useUrl: false },
      } as any,
    })
    const header = await vi.waitFor(() => wrapper.get('[role="columnheader"]'))

    return { wrapper, header }
  }

  const first = await visit()
  expect(first.header.attributes('aria-sort')).toBe('ascending')

  const column = (first.wrapper.findComponent({ name: 'TableHeaderCell' }).props() as any).column
  tableSetColumnSort([column], column)
  await vi.waitFor(() => expect(first.header.attributes('aria-sort')).toBe('none'))
  await vi.waitFor(() => expect(localStorage.getItem(storageKey)).toContain('"sort":null'))
  first.wrapper.unmount()

  const second = await visit()
  expect(second.header.attributes('aria-sort')).toBe('none')
  second.wrapper.unmount()
})
