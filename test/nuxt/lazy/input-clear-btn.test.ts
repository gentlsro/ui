import { mountSuspended } from '@nuxt/test-utils/runtime'
import { expect, it, onTestFinished, vi } from 'vitest'
import { holdChunk, pressKey, settle } from './lazy-overlay.utils'

const CONFIRMATION = '../../../app/components/MenuConfirmation/MenuConfirmation.vue'

// A clear button that asks first must not clear before the question has loaded, nor ask after Escape
it('clears only after its confirmation, which loads on the first press', async () => {
  const load = holdChunk(CONFIRMATION, () => import(CONFIRMATION))
  const { default: InputClearBtn } = await import('../../../app/components/Inputs/InputClearBtn.vue')
  const onClear = vi.fn()
  const wrapper = await mountSuspended(InputClearBtn, {
    attachTo: document.body,
    props: { clearConfirmation: 'Clear it?', onClear },
  })
  const getConfirmButton = () => document.querySelector<HTMLElement>('[data-slot="confirm-btn"]')

  onTestFinished(() => wrapper.unmount())

  await wrapper.find('button').trigger('click')
  await settle()
  await pressKey('Escape')
  await load()
  expect(getConfirmButton()).toBeNull()

  await wrapper.find('button').trigger('click')
  await vi.waitFor(() => expect(getConfirmButton()).not.toBeNull())
  expect(onClear).not.toHaveBeenCalled()

  getConfirmButton()!.click()
  expect(onClear).toHaveBeenCalledOnce()
})
