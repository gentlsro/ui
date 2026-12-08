// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, reactive, shallowRef } from 'vue'
import { MaskedNumber } from 'imask'
import type { FactoryOpts } from 'imask'
import { useInputUtils } from './useInputUtils'

vi.mock('./useInputWrapperUtils', () => ({
  useInputWrapperUtils: () => ({ getInputWrapperProps: () => ({}) }),
}))

vi.mock('../../../stores/ui.store', () => ({ useUIStore: () => ({}) }))

const disposers: Array<() => void> = []

afterEach(() => {
  disposers.splice(0).forEach(dispose => dispose())
  vi.restoreAllMocks()
  vi.useRealTimers()
})

async function settle() {
  for (let i = 0; i < 5; i++) {
    await nextTick()
  }
}

function inputHarness(initialValue: any = null, maskOptions: FactoryOpts = { mask: Number, radix: '.' }, extraProps = {}) {
  const props = reactive({ modelValue: initialValue, emptyValue: null, id: 'test-input', ...extraProps })
  const maskRef = shallowRef(maskOptions)
  let input: ReturnType<typeof useInputUtils>
  const emitted = vi.fn()
  const owner = defineComponent({
    props: Object.keys(props),
    emits: ['update:modelValue', 'focus', 'blur', 'clear'],
    setup(ownerProps, { emit }) {
      input = useInputUtils({ props: ownerProps as never, emit, maskRef })

      return () => h('input', { ref: input.el, value: input.masked.value })
    },
  })
  const component = defineComponent({
    emits: ['update:modelValue'],
    setup(_, { emit }) {
      return () => h(owner, {
        ...props,
        'onUpdate:modelValue': value => emit('update:modelValue', value),
      })
    },
  })
  const wrapper = mount(component, { attrs: { 'onUpdate:modelValue': emitted } })
  disposers.push(() => wrapper.unmount())

  return {
    props,
    emitted,
    wrapper,
    get input() {
      return input!
    },
  }
}

describe('input mask synchronization', () => {
  it('uses the typed formatter when an empty numeric field is set to zero', async () => {
    const mask = new MaskedNumber({
      mask: Number,
      radix: '.',
      scale: 2,
      normalizeZeros: false,
      format: value => value == null ? '' : value.toFixed(2),
    })
    const { props, wrapper } = inputHarness(null, mask)
    await settle()
    expect(wrapper.element.value).toBe('')

    props.modelValue = 0
    await settle()
    expect(wrapper.element.value).toBe('0.00')
  })

  it('displays zero after clearing and emits local changes once', async () => {
    const { props, input, wrapper, emitted } = inputHarness()
    await settle()
    expect(emitted).not.toHaveBeenCalled()

    input.model.value = 0
    await settle()
    expect(wrapper.element.value).toBe('0')
    expect(input.hasNoValue.value).toBe(false)
    expect(emitted.mock.calls).toEqual([[0]])

    props.modelValue = 0
    await settle()
    input.setTypedValue(0)
    await settle()
    expect(emitted).toHaveBeenCalledTimes(1)

    input.clear()
    await settle()
    expect(wrapper.element.value).toBe('')
    expect(input.hasNoValue.value).toBe(true)
    props.modelValue = null
    await settle()
    props.modelValue = 0
    await settle()
    expect(wrapper.element.value).toBe('0')
  })

  it.each([null, undefined, ''])('clears a populated number using emptyValue %s', async emptyValue => {
    const { input, wrapper } = inputHarness(12, undefined, { emptyValue })
    await settle()
    input.setTypedValue(emptyValue)
    await settle()
    expect(wrapper.element.value).toBe('')
    expect(input.model.value).toBe(emptyValue)
    input.setTypedValue(0)
    await settle()
    expect(wrapper.element.value).toBe('0')
  })

  it('debounces accepted values without delaying the display', async () => {
    vi.useFakeTimers()
    const { wrapper, emitted } = inputHarness(null, undefined, { debounce: 50 })
    await settle()
    await wrapper.get('input').setValue('1')
    await settle()
    await wrapper.get('input').setValue('12')
    await settle()
    expect(wrapper.element.value).toBe('12')
    expect(emitted).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(50)
    expect(emitted.mock.calls).toEqual([[12]])
  })
})
