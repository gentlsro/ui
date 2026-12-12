// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, shallowRef } from 'vue'
import type { FactoryOpts } from 'imask'
import { useInputMask } from './useInputMask'

const disposers: Array<() => void> = []
afterEach(() => disposers.splice(0).forEach(dispose => dispose()))

function fixture(initialValue: unknown, config: FactoryOpts) {
  const scope = effectScope()
  const maskOptions = shallowRef(config)
  const onAccept = vi.fn()
  const onComplete = vi.fn()
  const binding = scope.run(() => useInputMask(maskOptions, {
    initialValue,
    isEmptyValue: value => value === null || value === undefined,
    onAccept,
    onComplete,
  }))!
  disposers.push(() => scope.stop())

  return { binding, maskOptions, onAccept, onComplete, scope }
}

describe('input mask DOM ownership', () => {
  it('retains pre-mount writes, repeated zero and edits through ref replacement', async () => {
    const { binding, maskOptions } = fixture(null, { mask: Number, radix: ',', scale: 2, padFractionalZeros: true })
    binding.typed.value = 0
    binding.clear()
    binding.typed.value = 0
    expect(binding.masked.value).toBe('0,00')
    const first = document.createElement('input')
    binding.el.value = first
    await nextTick()
    expect(first.value).toBe('0,00')
    binding.typed.value = 12.5
    binding.el.value = undefined
    await nextTick()
    maskOptions.value = { mask: Number, radix: '.', scale: 2, padFractionalZeros: true }
    await nextTick()
    const second = document.createElement('textarea')
    binding.el.value = second
    await nextTick()
    expect(second.value).toBe('12.50')
    expect(binding.typed.value).toBe(12.5)
  })
})
