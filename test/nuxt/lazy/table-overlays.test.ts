import { mountSuspended } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { addOutsideButton, holdChunk, press, pressKey, settle } from './lazy-overlay.utils'

/**
 * Failure modes of a Table's parts whose code loads on the first use:
 * 1. The cell editor: characters typed before it is there are lost, Escape does not end the edit, or the editor
 *    appears without the focus. The same for characters after F2 or a double click, Backspace, Enter and Tab.
 *    What was typed for one cell reaches another one, or is dropped by a click elsewhere or refreshed rows.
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

  let wrapper: Awaited<ReturnType<typeof mountTable>>

  const getCell = (key: number) => wrapper.find<HTMLElement>(`.td[data-field="name"][data-key="${key}"]`).element
  const getNames = () => [getCell(1), getCell(2)].map(cell => cell.querySelector('input')?.value ?? cell.textContent?.trim())
  const waitForNames = (names: string[]) => vi.waitFor(() => expect(getNames()).toEqual(names))

  async function selectCell(props: Record<string, unknown> = {}) {
    wrapper = await mountTable({ editable: true, ...props })
    const cell = getCell(1)

    await press(cell)
    cell.focus()
    expect(document.activeElement).toBe(cell)

    return cell
  }

  async function typeKeys(...keys: string[]) {
    for (const key of keys) {
      await pressKey(key)
    }
  }

  /** The focus moves on the press, before the click */
  async function tap(cell: HTMLElement) {
    cell.focus()
    cell.dispatchEvent(new PointerEvent('click', { bubbles: true, cancelable: true, composed: true, pointerType: 'touch' }))
    await settle()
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

  it('saves what was typed in its own row when another row is tapped meanwhile', async () => {
    await selectCell()
    await typeKeys('B', 'o')
    await tap(getCell(2))
    await load()
    await waitForNames(['Bo', 'Grace'])
    await vi.waitFor(() => expect(document.activeElement).toBe(getCell(2).querySelector('input')))

    await pressKey('Enter')
    await settle()
    expect(getNames()).toEqual(['Bo', 'Grace'])
  })

  it('saves what was typed when another cell is clicked meanwhile', async () => {
    await selectCell()
    await typeKeys('B', 'o')
    await press(getCell(2))
    await load()
    await waitForNames(['Bo', 'Grace'])
    expect(document.querySelector('.active-edit-cell')).toBeNull()
    await vi.waitFor(() => expect(document.activeElement).toBe(getCell(2)))
  })

  it('leaves the focus where a press outside the table moved it, and saves', async () => {
    await selectCell()
    await typeKeys('B', 'o')

    const outside = addOutsideButton()

    onTestFinished(() => outside.remove())
    await press(outside)
    await load()
    await waitForNames(['Bo', 'Grace'])
    expect(document.querySelector('.active-edit-cell')).toBeNull()
    expect(document.activeElement).toBe(outside)
  })

  it('keeps what was typed when the rows are refreshed meanwhile', async () => {
    const cell = await selectCell()

    await typeKeys('B', 'o')
    await wrapper.setProps({ rows: [{ id: 1, name: 'Ada' }, { id: 2, name: 'Grace' }] })
    await settle()
    await pressKey('b')
    await load()
    await vi.waitFor(() => expect(cell.querySelector('input')?.value).toBe('Bob'))
    expect(document.activeElement).toBe(cell.querySelector('input'))
  })

  it.each([
    ['F2, then a character', ['F2', 'o'], 'Adao'],
    ['F2, then Backspace', ['F2', 'Backspace'], 'Ad'],
    ['Backspace after characters', ['B', 'o', 'Backspace'], 'B'],
    ['Backspace past the start', ['B', 'Backspace', 'Backspace', 'x'], 'x'],
  ])('applies %s', async (_name, keys, value) => {
    const cell = await selectCell()

    await typeKeys(...keys)
    await load()
    await vi.waitFor(() => expect(cell.querySelector('input')?.value).toBe(value))
    expect(document.activeElement).toBe(cell.querySelector('input'))
  })

  it('applies a character typed after a double click', async () => {
    const cell = await selectCell()

    cell.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }))
    await settle()
    await pressKey('o')
    await load()
    await vi.waitFor(() => expect(cell.querySelector('input')?.value).toBe('Adao'))
  })

  it('saves and moves on with Enter', async () => {
    await selectCell()
    await typeKeys('B', 'o', 'Enter')
    await load()
    await waitForNames(['Bo', 'Grace'])
    expect(document.querySelector('.active-edit-cell')).toBeNull()
    await vi.waitFor(() => expect(document.activeElement).toBe(getCell(2)))
  })

  it('goes on in the next cell with the keys after Enter', async () => {
    await selectCell()
    await typeKeys('B', 'o', 'Enter', 'E', 'v', 'e')
    await load()
    await waitForNames(['Bo', 'Eve'])
    await vi.waitFor(() => expect(document.activeElement).toBe(getCell(2).querySelector('input')))
  })

  it('saves and moves on with Tab', async () => {
    await selectCell()
    await typeKeys('B', 'o')
    expect((await pressKey('Tab')).defaultPrevented).toBe(true)
    await load()
    await waitForNames(['Bo', 'Grace'])
    expect(document.querySelector('.active-edit-cell')).toBeNull()
    await vi.waitFor(() => expect((document.activeElement as HTMLElement).dataset).toMatchObject({ key: '1', field: 'id' }))
  })

  it('keeps keys typed in another focused row while the first editor still loads', async () => {
    await selectCell()
    await typeKeys('B', 'o')

    const second = getCell(2)
    second.focus()
    await press(second)
    expect(document.activeElement).toBe(second)
    await typeKeys('E', 'v', 'e', 'Enter')

    await load()
    await waitForNames(['Bo', 'Eve'])
    expect(document.querySelector('.active-edit-cell')).toBeNull()
  })

  it('keeps an open draft in another focused row when typed without Enter before load', async () => {
    await selectCell()
    await typeKeys('B', 'o')

    const second = getCell(2)
    second.focus()
    await press(second)
    await typeKeys('E', 'v', 'e')

    await load()
    await waitForNames(['Bo', 'Eve'])
    await vi.waitFor(() => expect(document.activeElement).toBe(getCell(2).querySelector('input')))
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
