import { mountSuspended } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { addOutsideButton, holdChunk, press, pressKey, settle } from './lazy-overlay.utils'

/**
 * Failure modes of a picker whose code loads on the first opening:
 * 1. The opening that started the loading is lost, or opens twice (a Dialog first, then the Menu).
 * 2. Alt + ArrowDown opens the picker but leaves the focus in the input.
 * 3. A dismissal while it loads is ignored: the picker opens over whatever the user went on to.
 * 4. After a dismissed opening, or a closed picker, it no longer opens.
 * 5. Closing the picker does not give the focus back to the input.
 */
const PICKER = '../../../app/components/Inputs/DateInput/DateInputPicker.vue'
let load: () => Promise<void>

beforeEach(() => {
  load = holdChunk(PICKER, () => import(PICKER))
})

const getPicker = () => document.querySelector<HTMLElement>('[data-picker-for]')

async function mountDateInput(props: Record<string, unknown> = {}) {
  const { default: DateInput } = await import('../../../app/components/Inputs/DateInput/DateInput.vue')
  const onUpdate = vi.fn()
  const wrapper = await mountSuspended(DateInput, {
    attachTo: document.body,
    // (the picker gives the focus back as it starts to leave)
    global: { stubs: { transition: false } },
    props: { 'modelValue': '2026-03-10', 'onUpdate:modelValue': onUpdate, ...props },
  })
  const outside = addOutsideButton()

  onTestFinished(() => {
    wrapper.unmount()
    outside.remove()
  })

  return { input: wrapper.find('input').element, outside, onUpdate }
}

const waitForPicker = () => vi.waitFor(() => expect(getPicker()).not.toBeNull())

describe('dateInput whose picker still loads', () => {
  it('opens once from the press that started the loading, and picks a day', async () => {
    const { input, onUpdate } = await mountDateInput()

    await press(input)
    expect(getPicker()).toBeNull()

    await load()
    await waitForPicker()
    expect(document.querySelectorAll('[data-slot="menu"]')).toHaveLength(1)
    expect(document.querySelector('dialog')).toBeNull()
    expect(document.activeElement).toBe(input)

    const day = [...getPicker()!.querySelectorAll<HTMLElement>('button, [role="gridcell"]')]
      .find(el => el.textContent?.trim() === '17')!

    day.click()
    await vi.waitFor(() => expect(getPicker()).toBeNull())
    expect(String(onUpdate.mock.lastCall?.[0])).toBe('2026-03-17')
  })

  it('moves the focus into the calendar on Alt + ArrowDown, and back to the input on Escape', async () => {
    const { input } = await mountDateInput()

    input.focus()
    await pressKey('ArrowDown', { altKey: true })
    expect(document.activeElement).toBe(input)

    await load()
    await vi.waitFor(() => expect(getPicker()?.contains(document.activeElement)).toBe(true))

    await pressKey('Escape')
    await vi.waitFor(() => expect(getPicker()).toBeNull())
    expect(document.activeElement).toBe(input)

    // Loaded: the same keys open it again
    await pressKey('ArrowDown', { altKey: true })
    await vi.waitFor(() => expect(getPicker()?.contains(document.activeElement)).toBe(true))
  })

  it.each([
    ['Escape', () => pressKey('Escape')],
    ['a press outside', (els: { outside: HTMLElement }) => press(els.outside)],
    ['a second press on the input', (els: { input: HTMLElement }) => press(els.input)],
    ['the focus moving on', async (els: { outside: HTMLElement }) => {
      els.outside.focus()
      await settle()
    }],
    ['$hide', async () => {
      const { $hide } = await import('../../../app/utils/hide')

      $hide({ all: true })
      await settle()
    }],
  ])('stays closed after %s, and opens the next time', async (_name, dismiss) => {
    const { input, outside } = await mountDateInput()

    await press(input)
    await dismiss({ input, outside })
    await load()
    expect(getPicker()).toBeNull()

    outside.focus()
    await press(input)
    await waitForPicker()
  })
})
