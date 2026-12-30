import { mountSuspended } from '@nuxt/test-utils/runtime'
import { expect, it, onTestFinished } from 'vitest'
import { ComparatorEnum } from '$comparatorEnum'

import { TableColumn } from './models/table-column.model'
import Table from './Table.vue'

async function mountTable(filtered = true) {
  const wrapper = await mountSuspended(Table, {
    attachTo: document.body,
    props: {
      columns: [new TableColumn({
        field: 'name',
        filters: filtered ? [new FilterItem({ field: 'name', comparator: ComparatorEnum.CONTAINS, value: 'a' })] : [],
      })],
      rows: [{ id: 1, name: 'a' }],
      storageKey: null,
      noState: true,
      modifiers: { useUrl: false },
      autoFit: { onInit: false },
    } as any,
  })
  onTestFinished(() => wrapper.unmount())
  const el = wrapper.element as HTMLElement
  el.tabIndex = -1

  return {
    el,
    count: () => (wrapper.vm as any).getFetchPayload().tableData.columnFilters?.length ?? 0,
  }
}

async function press(target: EventTarget = document.activeElement ?? document.body) {
  const event = new KeyboardEvent('keydown', { key: 'd', ctrlKey: true, bubbles: true, cancelable: true })
  target.dispatchEvent(event)
  await nextTick()

  return event
}

it('clears the filters of the focused table only', async () => {
  const first = await mountTable()
  const second = await mountTable()
  expect([first.count(), second.count()]).toEqual([1, 1])

  first.el.focus()
  expect((await press()).defaultPrevented).toBe(true)
  expect([first.count(), second.count()]).toEqual([0, 1])

  // Nothing left to clear in the focused table: the other one keeps its filters, the browser its shortcut
  expect((await press()).defaultPrevented).toBe(false)
  expect(second.count()).toBe(1)
})

it('clears one table when the focus is in none', async () => {
  const first = await mountTable()
  const second = await mountTable()

  ;(document.activeElement as HTMLElement | null)?.blur()
  expect((await press()).defaultPrevented).toBe(true)
  expect([first.count(), second.count()]).toEqual([1, 0])
})

it('leaves the key to the browser without filters', async () => {
  await mountTable(false)

  expect((await press()).defaultPrevented).toBe(false)
})
