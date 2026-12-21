import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import type { Component } from 'vue'
import { addOutsideButton, holdChunk, press, pressKey, settle } from './lazy-overlay.utils'

/**
 * Failure modes of the layer an overlay holds while its code loads (its opener's element, which stays on the page):
 * 1. It stays in the stack once the overlay has opened or was called off, so `$hide()` asks it instead of the dialog.
 * 2. Each called off opening leaves another one.
 * And of dropping it:
 * 3. A real overlay loses its place while it leaves, so `$hide()` closes the one under it as well.
 */
const UI = '../../../app'

async function mountInDialog(input: Component, props: Record<string, unknown>) {
  const [{ default: Dialog }, { getHideableLayers }, { $hide }] = await Promise.all([
    import(`${UI}/components/Dialog/Dialog.vue`),
    import('../../../app/composables/useLayer'),
    import('../../../app/utils/hide'),
  ])
  const isOpen = ref(true)
  const wrapper = await mountSuspended(defineComponent({
    setup: () => () => h(Dialog, {
      'modelValue': isOpen.value,
      'onUpdate:modelValue': (value: boolean) => isOpen.value = value,
      'title': 'Member',
      'noTransition': true,
    }, { default: () => h(input, props) }),
  }), { attachTo: document.body, global: { stubs: { transition: false } } })
  const outside = addOutsideButton()

  onTestFinished(() => {
    wrapper.unmount()
    outside.remove()
  })
  await settle()

  return { isOpen, $hide, getTypes: () => getHideableLayers().map(layer => layer.type) }
}

describe('the layer of an overlay that still loads', () => {
  it('leaves the stack once a Selector has opened, so `$hide` closes the dialog around it', async () => {
    const MENU = `${UI}/components/Selector/SelectorMenu.vue`
    const load = holdChunk(MENU, () => import(MENU))
    const { default: Selector } = await import(`${UI}/components/Selector/Selector.vue`)
    const { isOpen, $hide, getTypes } = await mountInDialog(Selector, {
      options: [{ id: 1, label: 'Apple' }, { id: 2, label: 'Banana' }],
    })

    expect(getTypes()).toEqual(['dialog'])
    await press(document.querySelector<HTMLElement>('[role="combobox"]')!)
    expect(getTypes()).toEqual(['dialog', 'menu'])

    await load()
    const option = await vi.waitFor(() => {
      const el = document.querySelector<HTMLElement>('.selector-menu [role="option"]')

      expect(el).not.toBeNull()

      return el!
    })

    await press(option)
    expect(getTypes()).toEqual(['dialog'])
    $hide()
    await settle()
    expect(isOpen.value).toBe(false)
  })

  it('leaves the stack with each opening called off', async () => {
    const PICKER = `${UI}/components/Inputs/DateInput/DateInputPicker.vue`

    holdChunk(PICKER, () => import(PICKER))
    const { default: DateInput } = await import(`${UI}/components/Inputs/DateInput/DateInput.vue`)
    const { isOpen, $hide, getTypes } = await mountInDialog(DateInput, { modelValue: '2026-03-10' })
    const input = document.querySelector<HTMLElement>('.wrapper__body input')!

    for (let round = 0; round < 3; round++) {
      input.focus()
      await pressKey('ArrowDown', { altKey: true })
      expect(getTypes()).toEqual(['dialog', 'menu'])
      await pressKey('Escape')
      expect(getTypes()).toEqual(['dialog'])
    }

    $hide()
    await settle()
    expect(isOpen.value).toBe(false)
  })
})

it('a real overlay keeps its place in the stack until it has left the page', async () => {
  vi.resetModules()
  const { useLayer, getHideableLayers } = await import('../../../app/composables/useLayer')
  const el = ref<HTMLElement>()
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      useLayer({ el: () => el.value, onDismiss: () => {}, hideable: { type: 'menu', hide: () => {} } })

      return () => h('div')
    },
  }))
  const button = addOutsideButton()

  el.value = button
  await settle()
  el.value = undefined
  await settle()
  expect(getHideableLayers()).toHaveLength(1)
  button.remove()
  expect(getHideableLayers()).toHaveLength(0)
  wrapper.unmount()
})
