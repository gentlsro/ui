import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import type { PropType, Ref } from 'vue'
import { mount } from '@vue/test-utils'
import { initRef } from '#layers/utilities/app/utils/init-ref'

type Value = string | null | undefined

function mountModel(options: {
  props?: { 'modelValue'?: Value, 'onUpdate:modelValue'?: (value: Value) => void }
  defaultValue?: Value
  initWith?: { condition: () => boolean, fnc: () => Value }
} = {}) {
  let model: Ref<Value>
  const wrapper = mount(defineComponent({
    props: { modelValue: { type: String as PropType<string | null>, default: undefined } },
    emits: ['update:modelValue'],
    setup(props) {
      model = initRef({
        props,
        propName: 'modelValue',
        defaultValue: options.defaultValue,
        initWith: options.initWith,
      })

      return () => h('span', model.value ?? '')
    },
  }), { props: options.props })

  return { wrapper, model: model! }
}

describe('initRef model wrapper', () => {
  it('initializes through the controlled model only when the condition matches', () => {
    const update = vi.fn()
    const initialized = mountModel({
      props: { 'modelValue': undefined, 'onUpdate:modelValue': update },
      initWith: { condition: () => true, fnc: () => 'initial' },
    })
    const skipped = vi.fn(() => 'unused')
    const untouched = mountModel({ initWith: { condition: () => false, fnc: skipped } })
    try {
      expect(update).toHaveBeenCalledExactlyOnceWith('initial')
      expect(initialized.model.value).toBeUndefined()
      expect(skipped).not.toHaveBeenCalled()
    } finally {
      initialized.wrapper.unmount()
      untouched.wrapper.unmount()
    }
  })
})
