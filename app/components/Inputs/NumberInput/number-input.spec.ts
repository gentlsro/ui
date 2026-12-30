import { mountSuspended } from '@nuxt/test-utils/runtime'
import { expect, it, onTestFinished, vi } from 'vitest'

import NumberInput from './NumberInput.vue'

async function mountInput(props: Record<string, unknown> = {}) {
  const onUpdate = vi.fn()
  const wrapper = await mountSuspended(NumberInput, {
    props: { 'modelValue': 5, 'onUpdate:modelValue': onUpdate, ...props } as any,
  })
  onTestFinished(() => wrapper.unmount())
  const input = wrapper.get('input')

  async function paste(text: string) {
    const event = new Event('paste', { bubbles: true, cancelable: true })
    Object.assign(event, { clipboardData: { getData: () => text } })
    input.element.dispatchEvent(event)
    // The value is committed after a (zero) debounce
    await new Promise(resolve => setTimeout(resolve, 20))

    return onUpdate.mock.lastCall?.[0]
  }

  return { input, paste }
}

it('ignores a pasted text without a number', async () => {
  const { paste } = await mountInput()

  expect(await paste('abc')).toBeUndefined()
  expect(await paste(' ')).toBeUndefined()
  expect(await paste('42')).toBe(42)
})

it.each([{ readonly: true }, { disabled: true }])('ignores a paste into a field with %o', async props => {
  const { paste } = await mountInput(props)

  expect(await paste('42')).toBeUndefined()
})

it('opens a keyboard with a decimal separator unless the number is whole', async () => {
  expect((await mountInput()).input.attributes('inputmode')).toBe('decimal')
  expect((await mountInput({ fractionDigits: 0 })).input.attributes('inputmode')).toBe('numeric')
})
