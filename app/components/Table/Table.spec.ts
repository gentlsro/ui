import { afterEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { defineComponent, h } from 'vue'

import Table from './Table.vue'
import { TableColumn } from './models/table-column.model'

const rows = Array.from({ length: 5 }, (_, idx) => ({ id: idx + 1, name: `Name ${idx + 1}`, note: `Note ${idx + 1}`, secret: 'x' }))

// The test DOM has no layout, so the virtualized scroller would render no rows
const Scroller = defineComponent({
  props: ['rows'],
  setup: (props, { slots, expose }) => {
    expose({ rerender: () => {} })

    return () => h('div', props.rows.map((row: any, index: number) => slots.default?.({ row, index })))
  },
})

async function mountTable(props?: IItem) {
  const columns = [
    new TableColumn({ field: 'name', label: 'Name' }),
    new TableColumn({ field: 'note', label: 'Note' }),
    new TableColumn({ field: 'secret', label: 'Secret', noCopyBtn: true }),
  ]

  const wrapper = await mountSuspended(Table, {
    props: { rows, columns, rowKey: 'id', noState: true, showCopyBtn: true, storageKey: 'spec', scrollerConfig: { scrollerComponent: Scroller }, ...props },
    attachTo: document.body,
  })
  await flushPromises()

  function getCell(key: number, field: string) {
    return wrapper.get(`.td[data-key="${key}"][data-field="${field}"]`)
  }

  async function hover(key: number, field: string) {
    await getCell(key, field).trigger('pointerover')
    await flushPromises()

    return getCell(key, field)
  }

  return { wrapper, columns, hover }
}

describe('table copy button', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('moves one button to the hovered cell', async () => {
    const { wrapper, hover } = await mountTable()

    expect(wrapper.element.querySelectorAll('.copy-btn')).toHaveLength(0)

    const first = await hover(1, 'name')
    const btn = first.element.querySelector('.copy-btn')
    expect(btn).not.toBeNull()

    const second = await hover(3, 'note')
    expect(second.element.querySelector('.copy-btn')).toBe(btn)
    expect(wrapper.element.querySelectorAll('.copy-btn')).toHaveLength(1)
  })

  it('has no button in `noCopyBtn` columns or without `showCopyBtn`', async () => {
    const { hover } = await mountTable()
    expect((await hover(1, 'secret')).element.querySelector('.copy-btn')).toBeNull()

    const { hover: hoverDisabled } = await mountTable({ showCopyBtn: false })
    expect((await hoverDisabled(1, 'name')).element.querySelector('.copy-btn')).toBeNull()
  })
})

describe('table autofit', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('measures every column before it changes any width', async () => {
    const { wrapper, columns } = await mountTable({ autoFit: { onInit: false } })
    const visible = columns.map(({ field }) => (wrapper.vm as any).store().visibleColumns.value.find((col: TableColumn) => col.field === field))
    const initial = visible.map(col => col.width)
    const widthsWhileMeasuring: string[][] = []

    visible.forEach((col, idx) => {
      col.getAutoFitWidth = async () => {
        widthsWhileMeasuring.push(visible.map(({ width }) => width))

        return 100 + idx
      }
    })

    await (wrapper.vm as any).fitColumns(undefined, { mode: 'fit' })

    expect(widthsWhileMeasuring).toEqual([initial, initial, initial])
    expect(visible.map(col => col.width)).toEqual(['100px', '101px', '102px'])
  })
})
