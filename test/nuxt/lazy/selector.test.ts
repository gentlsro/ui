import { mountSuspended } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { addOutsideButton, holdChunk, press, pressKey, settle } from './lazy-overlay.utils'

/**
 * Failure modes of a menu whose code loads on the first opening:
 * 1. The opening that started the loading is lost, or the menu appears without its events (`picker-before-show`, …).
 * 2. What is typed while it loads is lost (a space in it too), or Enter does not pick its match; or it is still in the
 *    search of the next opening after a dismissal.
 * 3. A dismissal while it loads is ignored: the menu opens over whatever the user went on to, or its hide events run
 *    although it never showed.
 * 4. After a dismissed opening, or a closed menu, it no longer opens.
 * 5. The control points (`aria-controls`) at a listbox that is not there yet.
 * 6. Enter picks an option left from another search: of a remote Selector opened by typing, whose options of the last
 *    opening were loaded without that search.
 * 7. A pick does not reach the model, or closing does not give the focus back to the control.
 */
const MENU = '../../../app/components/Selector/SelectorMenu.vue'
let load: () => Promise<void>

beforeEach(() => {
  load = holdChunk(MENU, () => import(MENU))
})

const getMenu = () => document.querySelector<HTMLElement>('.selector-menu')
const getOptions = () => [...document.querySelectorAll<HTMLElement>('.selector-menu [role="option"]')]
const waitForMenu = () => vi.waitFor(() => expect(getOptions().length).toBeGreaterThan(0))

async function mountSelector(props: Record<string, unknown> = {}) {
  const { default: Selector } = await import('../../../app/components/Selector/Selector.vue')
  const events: string[] = []
  const onUpdate = vi.fn()
  const wrapper = await mountSuspended(Selector, {
    attachTo: document.body,
    props: {
      'options': [{ id: 1, label: 'Apple' }, { id: 2, label: 'Banana' }, { id: 3, label: 'Cherry' }],
      'emitKey': true,
      'onUpdate:modelValue': onUpdate,
      'onPickerBeforeShow': () => events.push('before-show'),
      'onPickerBeforeHide': () => events.push('before-hide'),
      ...props,
    },
  })
  const outside = addOutsideButton()

  onTestFinished(() => {
    wrapper.unmount()
    outside.remove()
  })

  return { control: wrapper.find<HTMLElement>('[role="combobox"]').element, outside, onUpdate, events }
}

describe('selector whose menu still loads', () => {
  it('opens from the press that started the loading, and picks an option', async () => {
    const { control, onUpdate, events } = await mountSelector()

    await press(control)
    expect(getMenu()).toBeNull()
    expect(control.getAttribute('aria-expanded')).toBe('true')
    expect(control.hasAttribute('aria-controls')).toBe(false)
    expect(events).toEqual([])

    await load()
    await waitForMenu()
    expect(events).toEqual(['before-show'])
    expect(control.hasAttribute('aria-controls')).toBe(true)

    await press(getOptions()[1]!)
    expect(onUpdate).toHaveBeenLastCalledWith(2)
    expect(control.getAttribute('aria-expanded')).toBe('false')
    expect(events).toEqual(['before-show', 'before-hide'])
    expect(document.activeElement).toBe(control)

    // Loaded: opens again
    await pressKey('ArrowDown')
    expect(control.getAttribute('aria-expanded')).toBe('true')
    expect(events).toEqual(['before-show', 'before-hide', 'before-show'])
  })

  it('opens with everything typed while it loads', async () => {
    const { control, onUpdate } = await mountSelector()

    await press(control)
    await pressKey('Escape')
    expect(control.getAttribute('aria-expanded')).toBe('false')

    // The first character opens the menu, the next ones join it
    await pressKey('b')
    await pressKey('a')
    await pressKey('n')
    await load()
    await waitForMenu()
    expect(getMenu()!.querySelector('input')!.value).toBe('ban')
    expect(getOptions().map(option => option.textContent?.trim())).toEqual(['Banana'])

    // Enter picks the match
    await vi.waitFor(() => expect(getOptions()[0]!.dataset.highlighted).toBeDefined())
    getMenu()!.querySelector('input')!.focus()
    await pressKey('Enter')
    expect(onUpdate).toHaveBeenLastCalledWith(2)
  })

  it('keeps the spaces of what is typed while it loads', async () => {
    const { control } = await mountSelector({ options: [{ id: 1, label: 'Chair' }, { id: 2, label: 'Chair 1' }] })

    control.focus()
    await pressKey('Escape')
    for (const key of 'Chair 1') {
      await pressKey(key)
    }
    await load()
    await waitForMenu()
    expect(getMenu()!.querySelector('input')!.value).toBe('Chair 1')
    expect(getOptions().map(option => option.textContent?.trim())).toEqual(['Chair 1'])
  })

  it('opens with an empty search after what was typed while it loaded was dismissed', async () => {
    const { control } = await mountSelector()

    control.focus()
    await pressKey('Escape')
    await pressKey('b')
    await pressKey('Escape')
    await load()
    await press(control)
    await waitForMenu()
    expect(getMenu()!.querySelector('input')!.value).toBe('')
    expect(getOptions()).toHaveLength(3)
  })

  it.each([
    ['Escape', () => pressKey('Escape')],
    ['a press outside', (els: { outside: HTMLElement }) => press(els.outside)],
    ['a second press on the control', (els: { control: HTMLElement }) => press(els.control)],
    ['the focus moving on', async (els: { outside: HTMLElement }) => {
      els.outside.focus()
      await settle()
    }],
  ])('stays closed after %s, and opens the next time', async (_name, dismiss) => {
    const { control, outside, events } = await mountSelector()

    await press(control)
    await dismiss({ control, outside })
    await load()
    expect(getMenu()).toBeNull()
    expect(control.getAttribute('aria-expanded')).toBe('false')
    expect(events).toEqual([])

    outside.focus()
    await press(control)
    await waitForMenu()
    expect(events).toEqual(['before-show'])
  })
})

describe('selector with a remote search', () => {
  const people = [{ id: 1, label: 'Ada' }, { id: 2, label: 'Bob' }]

  async function mountRemote(respond = async (search?: string) => people.filter(item => item.label.toLowerCase().includes(search ?? ''))) {
    void load()
    const fetchPeople = vi.fn(({ search }: { search?: string }) => respond(search))
    const mounted = await mountSelector({
      options: undefined,
      noFilter: true,
      loadData: { fnc: fetchPeople, payloadKey: '', onSearch: 300 },
    })

    await press(mounted.control)
    await waitForMenu()
    await vi.waitFor(() => expect(getOptions()[0]!.textContent).toContain('Ada'))
    await pressKey('Escape')
    await vi.waitFor(() => expect(getOptions()).toHaveLength(0))
    mounted.control.focus()

    return { ...mounted, fetchPeople }
  }

  async function pressEnterInMenu() {
    getMenu()!.querySelector('input')!.focus()
    await pressKey('Enter')
  }

  it('loads the typed search when it opens again, and picks its match', async () => {
    const { onUpdate, fetchPeople } = await mountRemote()

    expect(fetchPeople).toHaveBeenCalledTimes(1)
    await pressKey('b')
    await vi.waitFor(() => expect(getOptions().map(option => option.textContent?.trim())).toEqual(['Bob']))
    expect(fetchPeople).toHaveBeenCalledTimes(2)
    expect(fetchPeople.mock.lastCall![0].search).toBe('b')

    await vi.waitFor(() => expect(getOptions()[0]!.dataset.highlighted).toBeDefined())
    await pressEnterInMenu()
    expect(onUpdate).toHaveBeenLastCalledWith(2)
  })

  it('picks nothing while the typed search still loads', async () => {
    const response = Promise.withResolvers<void>()
    const { onUpdate } = await mountRemote(async search => {
      if (search) {
        await response.promise
      }

      return people.filter(item => item.label.toLowerCase().includes(search ?? ''))
    })

    await pressKey('b')
    await waitForMenu()
    await settle()
    expect(getOptions().filter(option => option.dataset.highlighted !== undefined)).toEqual([])
    await pressEnterInMenu()
    expect(onUpdate).not.toHaveBeenCalled()

    response.resolve()
    await vi.waitFor(() => expect(getOptions()[0]?.dataset.highlighted).toBeDefined())
    expect(getOptions().map(option => option.textContent?.trim())).toEqual(['Bob'])
  })

  it('does not load a search again whose options it still has', async () => {
    const { control, fetchPeople } = await mountRemote()

    await pressKey('b')
    await vi.waitFor(() => expect(getOptions().map(option => option.textContent?.trim())).toEqual(['Bob']))
    await pressKey('Escape')
    await vi.waitFor(() => expect(getOptions()).toHaveLength(0))
    control.focus()
    await pressKey('b')
    await waitForMenu()
    await settle()
    expect(fetchPeople).toHaveBeenCalledTimes(2)
  })

  it('reloads all options when reopened by click after a filtered search', async () => {
    const { control, fetchPeople } = await mountRemote()

    await pressKey('b')
    await vi.waitFor(() => expect(getOptions().map(option => option.textContent?.trim())).toEqual(['Bob']))
    expect(fetchPeople).toHaveBeenCalledTimes(2)

    await pressKey('Escape')
    await vi.waitFor(() => expect(getOptions()).toHaveLength(0))

    await press(control)
    await waitForMenu()
    await vi.waitFor(() => expect(getOptions().map(option => option.textContent?.trim())).toEqual(['Ada', 'Bob']))
    expect(fetchPeople).toHaveBeenCalledTimes(3)
    expect(fetchPeople.mock.lastCall![0].search).toBe('')
  })
})
