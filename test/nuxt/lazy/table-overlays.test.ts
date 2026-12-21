import { mountSuspended } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { holdChunk, press, pressKey, settle } from './lazy-overlay.utils'

/**
 * Failure modes of a Table's parts whose code loads on the first use:
 * 1. The cell editor: characters typed before it is there are lost, Escape does not end the edit, or the editor
 *    appears without the focus.
 * 2. The column menu: the press that loads it is lost, Escape does not call it off, or its button no longer names it
 *    (`aria-expanded`, `aria-controls` to a `dialog`).
 * 3. The search help: the same, and one press both opens and closes it once it is loaded.
 */
const TABLE = '../../../app/components/Table'

async function mountTable(props: Record<string, unknown> = {}) {
  const [{ createTooltipHost, tooltipHostKey }, { default: Table }, { TableColumn }] = await Promise.all([
    import('../../../app/components/Tooltip/composables/useTooltipHost'),
    import(`${TABLE}/Table.vue`),
    import(`${TABLE}/models/table-column.model.ts`),
  ])
  const wrapper = await mountSuspended(Table, {
    attachTo: document.body,
    // (the app's plugin provided it under the key of the modules `holdChunk` dropped)
    global: { provide: { [tooltipHostKey as symbol]: createTooltipHost() } },
    props: {
      rows: [{ id: 1, name: 'Ada' }, { id: 2, name: 'Grace' }],
      columns: [
        new TableColumn({ field: 'name', label: 'Name', filterable: true, sortable: true, searchable: true }),
        new TableColumn({ field: 'id', label: 'Id' }),
      ],
      rowKey: 'id',
      ...props,
    },
  })

  onTestFinished(() => wrapper.unmount())
  await settle()

  return wrapper
}

describe('a cell editor that still loads', () => {
  let load: () => Promise<void>

  beforeEach(() => {
    load = holdChunk(`${TABLE}/TableCellEditor.vue`, () => import(`${TABLE}/TableCellEditor.vue`))
  })

  async function selectCell() {
    const wrapper = await mountTable({ editable: true })
    const cell = wrapper.find<HTMLElement>('.td[data-field="name"][data-key="1"]').element

    await press(cell)
    cell.focus()
    expect(document.activeElement).toBe(cell)

    return cell
  }

  it('starts with everything typed meanwhile, and the focus', async () => {
    const cell = await selectCell()

    await pressKey('B')
    await pressKey('o')
    await pressKey('b')
    expect(cell.querySelector('input')).toBeNull()

    await load()
    await vi.waitFor(() => expect(cell.querySelector('input')?.value).toBe('Bob'))
    expect(document.activeElement).toBe(cell.querySelector('input'))
  })

  it('does not appear after Escape, and opens the next time in the same tick', async () => {
    const cell = await selectCell()

    await pressKey('B')
    await pressKey('Escape')
    await load()
    expect(cell.querySelector('input')).toBeNull()
    expect(cell.textContent).toContain('Ada')

    await pressKey('F2')
    await vi.waitFor(() => expect(cell.querySelector('input')?.value).toBe('Ada'))
    expect(document.activeElement).toBe(cell.querySelector('input'))
  })
})

describe('a column menu that still loads', () => {
  const MENU = `${TABLE}/TableHeader/TableHeaderFilterMenu.vue`

  it('opens from its button, which names it', async () => {
    const load = holdChunk(MENU, () => import(MENU))
    const wrapper = await mountTable()
    const button = wrapper.find<HTMLElement>('.filter-btn').element
    const getMenu = () => document.querySelector<HTMLElement>('[data-slot="menu"]')

    expect(button.getAttribute('aria-expanded')).toBe('false')

    // Called off
    await press(button)
    expect(button.getAttribute('aria-expanded')).toBe('true')
    await pressKey('Escape')
    expect(button.getAttribute('aria-expanded')).toBe('false')
    await load()
    expect(getMenu()).toBeNull()

    await press(button)
    await vi.waitFor(() => expect(getMenu()).not.toBeNull())
    expect(getMenu()!.getAttribute('role')).toBe('dialog')
    expect(getMenu()!.id).toBe(button.getAttribute('aria-controls'))
    expect(getMenu()!.textContent).toContain('Name')

    await pressKey('Escape')
    await vi.waitFor(() => expect(getMenu()).toBeNull())
    expect(button.getAttribute('aria-expanded')).toBe('false')
  })
})

describe('a search help that still loads', () => {
  const MENU = '../../../app/components/Menu/Menu.vue'

  it('toggles from its button', async () => {
    const load = holdChunk(MENU, () => import(MENU))
    const wrapper = await mountTable({ features: ['search'] })
    const button = wrapper.find<HTMLElement>('.table-search__help').element
    const getHelp = () => document.querySelector<HTMLElement>('.table-search-help')

    await press(button)
    expect(button.getAttribute('aria-expanded')).toBe('true')
    await press(button)
    expect(button.getAttribute('aria-expanded')).toBe('false')
    await press(button)
    await load()
    await vi.waitFor(() => expect(getHelp()).not.toBeNull())
    expect(getHelp()!.closest('[role="dialog"]')!.id).toBe(button.getAttribute('aria-controls'))

    await press(button)
    await vi.waitFor(() => expect(getHelp()).toBeNull())
    await press(button)
    await vi.waitFor(() => expect(getHelp()).not.toBeNull())
  })
})
