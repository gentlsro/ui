import { mountSuspended } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import type { Component } from 'vue'
import { addOutsideButton, holdChunk, press, pressKey, settle } from './lazy-overlay.utils'

/**
 * Failure modes of a submit confirmation whose code loads on the first submit:
 * 1. The first submit falls through to the `confirmation` event, or submits without asking.
 * 2. The confirmation opens without the focus on its confirm button, so Enter does not confirm.
 * 3. A dismissal (Escape, a press elsewhere, cancelling the edit, the parent ending it, closing the Drawer or Dialog
 *    around the form) while it loads is ignored: the confirmation of a hidden form opens and submits it.
 * 4. It no longer opens after a dismissal or a confirmed submit.
 * And of the parts around it:
 * 5. The errors do not show, or a failed submit does not focus the first invalid field.
 * 6. A Dialog or Drawer holding the form loses all this after it was closed and opened again.
 */
const CONFIRMATION = '../../../app/components/MenuConfirmation/MenuConfirmation.vue'
let load: () => Promise<void>

beforeEach(() => {
  load = holdChunk(CONFIRMATION, () => import(CONFIRMATION))
})

const getConfirmButton = () => document.querySelector<HTMLElement>('[data-slot="confirm-btn"]')
const getSubmitButton = () => document.querySelector<HTMLElement>('[data-cy="save-button"]')!
const waitForConfirmation = () => vi.waitFor(() => expect(document.activeElement).toBe(getConfirmButton()))

async function mount(component: Component, props: Record<string, unknown> = {}) {
  const wrapper = await mountSuspended(component, {
    attachTo: document.body,
    global: { stubs: { transition: false } },
    props,
  })
  const outside = addOutsideButton()

  onTestFinished(() => {
    wrapper.unmount()
    outside.remove()
  })

  return { wrapper, outside }
}

async function mountForm(props: Record<string, unknown> = {}) {
  const { default: Form } = await import('../../../app/components/Form/Form.vue')
  const onSubmit = vi.fn()
  const onConfirmation = vi.fn()

  return {
    ...await mount(Form, { submitConfirmation: true, isEditing: true, onSubmit, onConfirmation, ...props }),
    onSubmit,
    onConfirmation,
  }
}

describe('form whose confirmation still loads', () => {
  it('asks once it has loaded, with the focus on the confirm button, and submits', async () => {
    const { onSubmit, onConfirmation } = await mountForm()

    getSubmitButton().click()
    getSubmitButton().click()
    await settle()
    await load()
    await waitForConfirmation()
    expect(document.querySelectorAll('[data-slot="confirm-btn"]')).toHaveLength(1)
    expect(onSubmit).not.toHaveBeenCalled()

    getConfirmButton()!.click()
    await vi.waitFor(() => expect(getConfirmButton()).toBeNull())
    expect(onSubmit).toHaveBeenCalledOnce()
    expect(onConfirmation).not.toHaveBeenCalled()

    // Loaded: asks again
    getSubmitButton().click()
    await waitForConfirmation()
    expect(onSubmit).toHaveBeenCalledOnce()
  })

  it.each([
    ['Escape', () => pressKey('Escape')],
    ['a press outside', (els: { outside: HTMLElement }) => press(els.outside)],
    ['cancelling the edit', async () => {
      document.querySelector<HTMLElement>('[data-onboarding="form-cancel-btn"]')!.click()
      await settle()
    }],
  ])('does not ask after %s', async (_name, dismiss) => {
    const { wrapper, outside, onSubmit } = await mountForm({ editControls: true })

    getSubmitButton().click()
    await settle()
    await dismiss({ outside })
    await load()
    expect(getConfirmButton()).toBeNull()
    expect(onSubmit).not.toHaveBeenCalled()

    await wrapper.setProps({ isEditing: false })
    await wrapper.setProps({ isEditing: true })
    getSubmitButton().click()
    await waitForConfirmation()
  })

  it('does not ask once the parent has ended the edit', async () => {
    const { wrapper, onSubmit } = await mountForm()

    getSubmitButton().click()
    await settle()
    await wrapper.setProps({ isEditing: false })
    await load()
    expect(getConfirmButton()).toBeNull()

    await wrapper.setProps({ isEditing: true })
    await settle()
    expect(getConfirmButton()).toBeNull()
    getSubmitButton().click()
    await waitForConfirmation()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('emits `confirmation` for a form without a submit button', async () => {
    const { wrapper, onConfirmation } = await mountForm({ noSubmit: true })

    await wrapper.find('form').trigger('submit')
    await settle()
    expect(onConfirmation).toHaveBeenCalledOnce()
  })
})

describe('form in an overlay', () => {
  // A form that fails its first submit, in the overlay the test names
  async function mountOverlay(name: 'Dialog' | 'Drawer') {
    const [{ default: Overlay }, { default: Form }, { default: TextInput }] = await Promise.all([
      name === 'Dialog'
        ? import('../../../app/components/Dialog/Dialog.vue')
        : import('../../../app/components/Drawer/Drawer.vue') as Promise<{ default: Component }>,
      import('../../../app/components/Form/Form.vue'),
      import('../../../app/components/Inputs/TextInput/TextInput.vue'),
    ])
    const isOpen = ref(false)
    const errors = ref<string[]>([])
    const onSubmit = vi.fn()

    const { outside } = await mount(defineComponent({
      setup() {
        return () => h(Overlay, {
          'modelValue': isOpen.value,
          'onUpdate:modelValue': (value: boolean) => isOpen.value = value,
          'title': 'Member',
          'noTransition': true,
        }, {
          default: () => h(Form, {
            submitConfirmation: true,
            noEditControls: true,
            errors: errors.value,
            onSubmit: () => {
              onSubmit()
              errors.value = ['The name is missing']
            },
          }, {
            default: () => h(TextInput, {
              'label': 'Name',
              'modelValue': '',
              'aria-label': 'Name',
              'inputProps': { 'aria-invalid': errors.value.length ? 'true' : undefined },
            }),
          }),
        })
      },
    }))

    return { isOpen, errors, onSubmit, outside }
  }

  it.each(['Dialog', 'Drawer'] as const)('confirms, reports the errors and focuses the field each time the %s opens', async name => {
    const { isOpen, errors, onSubmit } = await mountOverlay(name)

    void load()

    for (let round = 1; round <= 3; round++) {
      isOpen.value = true
      await vi.waitFor(() => expect(getSubmitButton()).not.toBeNull())
      await settle()

      getSubmitButton().click()
      await waitForConfirmation()
      getConfirmButton()!.click()

      await vi.waitFor(() => expect(document.querySelector('[data-slot="form-errors"]')?.textContent).toContain('The name is missing'))
      expect(onSubmit).toHaveBeenCalledTimes(round)
      await vi.waitFor(() => expect(document.activeElement?.getAttribute('aria-invalid')).toBe('true'))

      isOpen.value = false
      errors.value = []
      await settle()
      expect(document.querySelector('[data-slot="form-errors"]')).toBeNull()
    }
  })

  it.each(['Dialog', 'Drawer'] as const)('does not ask for the form of a %s closed meanwhile', async name => {
    const { isOpen, onSubmit, outside } = await mountOverlay(name)

    isOpen.value = true
    await vi.waitFor(() => expect(getSubmitButton()).not.toBeNull())
    await settle()
    getSubmitButton().click()
    await settle()

    isOpen.value = false
    await settle()
    outside.focus()
    await load()
    expect(getConfirmButton()).toBeNull()
    expect(document.activeElement).toBe(outside)
    expect(onSubmit).not.toHaveBeenCalled()

    // Opened again: it asks for the next submit only
    isOpen.value = true
    await vi.waitFor(() => expect(getSubmitButton()).not.toBeNull())
    await settle()
    expect(getConfirmButton()).toBeNull()
    getSubmitButton().click()
    await waitForConfirmation()
  })
})
