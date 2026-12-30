import { mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h, inject } from 'vue'
import { expect, it, onTestFinished, vi } from 'vitest'

import Form from './Form.vue'
import { formBeforeSubmitKey } from './provide/form.provide'
import type { IFormSubmitCheck } from './provide/form.provide'

async function mountForm(check: IFormSubmitCheck, props: Record<string, unknown> = {}) {
  const Field = defineComponent({
    setup() {
      inject(formBeforeSubmitKey)!(check)

      return () => null
    },
  })
  const wrapper = await mountSuspended(Form, { props: props as any, slots: { default: () => h(Field) } })
  onTestFinished(() => wrapper.unmount())

  return {
    wrapper,
    submit: () => wrapper.get('form').trigger('submit'),
    isBusy: () => wrapper.get('form').attributes('aria-busy') === 'true',
  }
}

it('does not reload the page with the fields in the URL when it is submitted before hydration', async () => {
  const { wrapper } = await mountForm(() => undefined)

  expect(wrapper.get('form').attributes('method')).toBe('dialog')
})

it('waits for a pending check, also for one that starts meanwhile, then submits once', async () => {
  const pending = Promise.withResolvers<undefined>()
  const next = Promise.withResolvers<undefined>()
  const waits = [pending.promise, next.promise]
  const { wrapper, submit, isBusy } = await mountForm(() => waits.shift())

  await submit()
  await submit()
  expect(isBusy()).toBe(true)
  expect(wrapper.emitted('submit')).toBeUndefined()

  pending.resolve(undefined)
  await vi.waitFor(() => expect(waits).toHaveLength(0))
  expect(isBusy()).toBe(true)
  expect(wrapper.emitted('submit')).toBeUndefined()

  next.resolve(undefined)
  await vi.waitFor(() => expect(wrapper.emitted('submit')).toHaveLength(1))
  expect(isBusy()).toBe(false)
})

it('shows the message of a failed check until the next submit', async () => {
  let message: string | undefined = 'The image failed'
  const { wrapper, submit } = await mountForm(() => message ? Promise.resolve(message) : undefined)

  await submit()
  // (the errors' code loads when they first show)
  await vi.waitFor(() => expect(wrapper.text()).toContain('The image failed'), { timeout: 10_000 })
  expect(wrapper.emitted('submit')).toBeUndefined()

  message = undefined
  await submit()
  await vi.waitFor(() => expect(wrapper.emitted('submit')).toHaveLength(1))
  expect(wrapper.text()).not.toContain('The image failed')
})

it('does not submit once the edit was cancelled during the wait', async () => {
  const pending = Promise.withResolvers<undefined>()
  const { wrapper, submit, isBusy } = await mountForm(() => pending.promise, { isEditing: true, editControls: true })

  await submit()
  await wrapper.get('[data-onboarding="form-cancel-btn"]').trigger('click')
  await vi.waitFor(() => expect(isBusy()).toBe(false))
  pending.resolve(undefined)
  await new Promise(resolve => setTimeout(resolve))
  expect(wrapper.emitted('submit')).toBeUndefined()
})

it('does not submit after Ctrl+E cancelled a form without edit controls during the wait', async () => {
  const pending = Promise.withResolvers<undefined>()
  const { wrapper, submit, isBusy } = await mountForm(() => pending.promise)
  const button = document.createElement('button')
  wrapper.get('form').element.append(button)
  document.body.append(wrapper.element)

  await submit()
  button.focus()
  button.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', ctrlKey: true, bubbles: true }))
  expect(wrapper.emitted('cancel')).toHaveLength(1)
  await vi.waitFor(() => expect(isBusy()).toBe(false))
  expect(wrapper.emitted('submit')).toBeUndefined()
})
