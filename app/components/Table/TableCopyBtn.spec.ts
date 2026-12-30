import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { defineComponent, h } from 'vue'

import Table from './Table.vue'
import { TableColumn } from './models/table-column.model'

const rows = Array.from({ length: 5 }, (_, idx) => ({
  id: idx + 1,
  name: `Name ${idx + 1}`,
  note: `Note ${idx + 1}`,
  secret: 'x',
}))

// The test DOM has no layout, so the virtualized scroller would render no rows
const Scroller = defineComponent({
  props: ['rows'],
  setup: (props, { slots, expose }) => {
    expose({ rerender: () => {}, updateRowHeight: () => {} })

    return () => h('div', props.rows.map((row: any, index: number) => slots.default?.({ row, index })))
  },
})

const writeText = vi.fn()

async function mountTable(props?: IItem) {
  const columns = [
    new TableColumn({ field: 'name', label: 'Name' }),
    new TableColumn({ field: 'note', label: 'Note', format: (row: any) => `* ${row.note}` }),
    new TableColumn({ field: 'secret', label: 'Secret', noCopyBtn: true }),
  ]

  const wrapper = await mountSuspended(Table, {
    props: { rows, columns, rowKey: 'id', showCopyBtn: true, scrollerConfig: { scrollerComponent: Scroller }, ...props },
    attachTo: document.body,
  })
  await flushPromises()

  const getBtns = () => (wrapper.element as HTMLElement).querySelectorAll('.copy-btn')

  /** Hovers the cell and returns the copy button in it */
  async function hover(key: number, field: string) {
    const cell = wrapper.get(`.td[data-key="${key}"][data-field="${field}"]`)
    await cell.get('span').trigger('mouseover')
    await flushPromises()

    return cell.element.querySelector<HTMLElement>('.copy-btn')
  }

  return { wrapper, getBtns, hover }
}

describe('table copy button', () => {
  beforeAll(() => {
    // What VueUse's `useClipboard` writes with
    const permission = Object.assign(new EventTarget(), { state: 'granted' })
    vi.stubGlobal('ClipboardItem', class {
      constructor(public data: Record<string, string>) {}
    })
    Object.defineProperty(navigator, 'permissions', { configurable: true, value: { query: async () => permission } })
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { write: async ([item]: [{ data: Record<string, string> }]) => writeText(item.data['text/plain']) },
    })
  })

  afterEach(() => {
    document.body.innerHTML = ''
    writeText.mockClear()
  })

  it('moves one button to the hovered cell', async () => {
    const { getBtns, hover } = await mountTable()
    expect(getBtns()).toHaveLength(0)

    const btn = await hover(1, 'name')
    expect(btn).not.toBeNull()
    expect(await hover(3, 'note')).toBe(btn)
    expect(getBtns()).toHaveLength(1)
  })

  it('copies the formatted value of the cell it is in, and starts fresh in the next one', async () => {
    const { hover } = await mountTable()

    const btn = await hover(2, 'note')
    btn!.click()
    await flushPromises()
    expect(writeText).toHaveBeenLastCalledWith('* Note 2')
    expect(btn!.dataset.state).toBe('copied')

    const next = await hover(4, 'name')
    expect(next!.dataset.state).toBe('idle')
    next!.click()
    await flushPromises()
    expect(writeText).toHaveBeenLastCalledWith('Name 4')
  })

  it('has no button in `noCopyBtn` columns or without `showCopyBtn`', async () => {
    const { hover } = await mountTable()
    expect(await hover(1, 'secret')).toBeNull()

    const { hover: hoverDisabled } = await mountTable({ showCopyBtn: false })
    expect(await hoverDisabled(1, 'name')).toBeNull()
  })

  it('goes away while its cell is edited', async () => {
    const { wrapper, getBtns, hover } = await mountTable({ editable: true })
    expect(await hover(1, 'name')).not.toBeNull()

    await wrapper.get('.td[data-key="1"][data-field="name"]').trigger('dblclick')
    await vi.waitFor(() => expect(wrapper.find('.td[data-editing]').exists()).toBe(true))
    expect(getBtns()).toHaveLength(0)
  })

  it('goes away with its row', async () => {
    const { wrapper, getBtns, hover } = await mountTable()
    await hover(5, 'name')

    await wrapper.setProps({ rows: rows.slice(0, 2) })
    await flushPromises()
    expect(getBtns()).toHaveLength(0)
    expect(await hover(1, 'name')).not.toBeNull()
  })
})
