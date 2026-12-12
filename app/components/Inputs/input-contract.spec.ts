import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import ChipInput from './ChipInput/ChipInput.vue'
import type { IInputExpose } from './types/input-contract.type'

describe('input contracts', () => {
  it('commits chip drafts before blur and supplies focus and clear to both addons', async () => {
    const order: string[] = []
    const addon = ({ clear, focus }: Pick<IInputExpose, 'clear' | 'focus'>) => {
      expect(typeof focus).toBe('function')

      return h('button', { onClick: () => clear(false) }, 'Reset')
    }
    const field = await mountSuspended(ChipInput, {
      props: {
        'onUpdate:modelValue': () => order.push('update'),
        'onBlur': () => order.push('blur'),
      },
      slots: { prepend: addon, append: addon, hint: () => 'Separate with commas' },
    })
    try {
      const input = field.get('input')
      expect(field.vm.getInputElement()).toBe(input.element)
      expect(field.text()).toContain('Separate with commas')
      await input.trigger('focus')
      expect(field.emitted('focus')).toHaveLength(1)
      expect(field.vm.isTouched()).toBe(true)
      await input.setValue('one,two')
      await input.trigger('blur')
      expect(order).toEqual(['update', 'blur'])
      expect(field.emitted('blur')).toEqual([[expect.any(FocusEvent)]])
      expect(field.emitted('update:modelValue')).toEqual([[['one', 'two']]])
      await field.get('[data-slot="prepend"] button').trigger('click')
      await field.get('[data-slot="append"] button').trigger('click')
      expect(field.emitted('clear')).toHaveLength(2)
    } finally {
      field.unmount()
    }
  })
})
