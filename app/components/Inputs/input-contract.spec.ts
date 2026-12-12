import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import type { Component } from 'vue'
import ChipInput from './ChipInput/ChipInput.vue'
import DurationInput from './DurationInput/DurationInput.vue'
import IconInput from './IconInput/IconInput.vue'
import TextInput from './TextInput/TextInput.vue'
import SearchInput from './TextInput/SearchInput.vue'
import type { IInputExpose } from './types/input-contract.type'

describe('input contracts', () => {
  it('respects search defaults, explicit props and custom field slots', async () => {
    const field = await mountSuspended(SearchInput, {
      props: { label: 'Search', modelValue: 'Prague' },
      slots: {
        label: () => h('span', 'Custom label'),
        hint: () => h('span', 'Custom hint'),
      },
    })
    try {
      const input = field.get('input')
      expect(input.attributes('name')).toBe('_search')
      expect(field.text()).toContain('Custom label')
      expect(field.text()).toContain('Custom hint')
      await vi.waitFor(() => expect(field.find('[data-slot="clear"]').exists()).toBe(true))
      await field.setProps({ clearable: false, name: 'city' })
      expect(input.attributes('name')).toBe('city')
      expect(field.find('[data-slot="clear"]').exists()).toBe(false)
      expect(field.vm.getInputElement()).toBe(input.element)
      expect(field.vm.isTouched()).toBe(false)
      await input.trigger('focus')
      expect(field.vm.isTouched()).toBe(true)
    } finally {
      field.unmount()
    }
  })

  it('forwards duration input events once and exposes the underlying control', async () => {
    const field = await mountSuspended(DurationInput, { props: { modelValue: 3600000, clearable: true } })
    try {
      const input = field.get('input')
      expect(field.vm.getInputElement()).toBe(input.element)
      await input.trigger('focus')
      await input.trigger('keypress', { key: 'Enter' })
      await input.trigger('blur')
      expect(field.emitted('enter')).toEqual([[expect.any(KeyboardEvent)]])
      expect(field.emitted('blur')).toEqual([[expect.any(FocusEvent)]])
      field.vm.clear(false)
      await vi.waitFor(() => expect(field.emitted('clear')).toHaveLength(1))
    } finally {
      field.unmount()
    }
  })

  it.each<[string, Component]>([
    ['ChipInput', ChipInput],
    ['TextInput', TextInput],
    ['IconInput', IconInput],
  ])('%s keeps focus on actions and forwards padding clicks to the input', async (_, component) => {
    const action = ({ clear }: Pick<IInputExpose, 'clear'>) =>
      h('button', { onClick: () => clear(false) }, [h('span', 'Reset')])
    const field = await mountSuspended(component, {
      attachTo: document.body,
      props: { label: 'Value' },
      slots: {
        label: () => h('span', 'Custom label'),
        hint: () => h('span', 'Custom hint'),
        prepend: action,
        append: action,
      },
    })
    try {
      const input = field.get('input')
      expect(field.text()).toContain('Custom label')
      expect(field.text()).toContain('Custom hint')
      for (const slot of ['prepend', 'append']) {
        const button = field.get<HTMLButtonElement>(`[data-slot="${slot}"] button`)
        button.element.focus()
        await button.get('span').trigger('click')
        await vi.waitFor(() => expect(field.emitted('clear')).toHaveLength(slot === 'prepend' ? 1 : 2))
        expect(document.activeElement).toBe(button.element)
      }
      await field.get('[data-slot="below"] span').trigger('click')
      expect(document.activeElement).not.toBe(input.element)
      await field.get('[data-slot="field"]').trigger('click')
      await vi.waitFor(() => expect(document.activeElement).toBe(input.element))
    } finally {
      field.unmount()
    }
  })

  it('preserves chip input focus by default and restores it on request', async () => {
    const field = await mountSuspended(ChipInput, { attachTo: document.body })
    try {
      const input = field.get('input')
      field.vm.clear()
      expect(document.activeElement).not.toBe(input.element)
      field.vm.clear(true)
      expect(document.activeElement).toBe(input.element)
      await input.setValue('uncommitted')
      field.vm.clear()
      expect(document.activeElement).toBe(input.element)
      field.vm.blur()
      expect(field.emitted('update:modelValue')?.at(-1)).toEqual([[]])
    } finally {
      field.unmount()
    }
  })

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
