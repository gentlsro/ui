import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import Btn from './Btn.vue'

describe('btn theme overrides', () => {
  it.each([undefined, '/example'])('merges slots after callback defaults for to=%s', async to => {
    const button = await mountSuspended(Btn, {
      props: {
        label: 'Save',
        preset: 'SAVE',
        to,
        ui: {
          base: 'rounded-full px-5 text-on-primary',
          containerClass: ({ defaults }) => [defaults.all, 'px-1', { 'shadow-sm': true }],
          icon: 'size-6',
          label: 'text-left',
          labelClass: ({ defaults }) => [defaults.base, defaults.sizes.sm, 'text-right'],
          labelStyle: () => ({ letterSpacing: '1px' }),
          focusHelper: 'rounded-none',
        },
      },
    })

    try {
      const root = button.get('[data-slot="btn"]')
      expect(root.element.tagName).toBe(to ? 'A' : 'BUTTON')
      expect(root.classes()).toEqual(expect.arrayContaining(['rounded-full', 'px-5', 'shadow-sm', 'text-on-primary']))
      for (const conflict of ['rounded-custom', 'px-1', 'px-3', 'text-positive-ink']) {
        expect(root.classes()).not.toContain(conflict)
      }
      const label = button.get('[data-slot="label"]')
      expect(label.classes()).toEqual(expect.arrayContaining(['text-left', 'py-1', 'max-w-full']))
      expect(label.classes()).not.toContain('text-right')
      expect(label.attributes('style')).toContain('letter-spacing: 1px')
      expect(button.get('[data-slot="icon"]').classes()).toContain('size-6')
      expect(button.get('[data-slot="focus-helper"]').classes()).toContain('rounded-none')
    } finally {
      button.unmount()
    }
  })

  it.each([undefined, '/example'])('keeps a slotted icon in place under the loader for to=%s', async to => {
    const button = await mountSuspended(Btn, {
      props: { label: 'Save', to },
      slots: { icon: '<svg />' },
    })

    try {
      const icon = button.get('[data-slot="icon-box"] svg').element
      await button.setProps({ loading: true })
      expect(button.get('[data-slot="icon-box"] svg').element).toBe(icon)
      expect(button.find('[data-slot="icon-box"] [data-slot="loading"]').exists()).toBe(true)
      expect(button.get('[data-slot="label"]').text()).toBe('Save')
      await button.setProps({ loading: false })
      expect(button.find('[data-slot="loading"]').exists()).toBe(false)
    } finally {
      button.unmount()
    }
  })

  it('updates both loading parts and restores size variants when overrides are removed', async () => {
    const button = await mountSuspended(Btn, {
      props: { loading: true, ui: { loading: 'opacity-50', loader: 'size-7' } },
    })

    try {
      const loader = button.get('[data-slot="loader"]')
      expect(button.get('[data-slot="loading"]').classes()).toContain('opacity-50')
      expect(loader.classes()).toContain('size-7')
      expect(loader.classes()).not.toContain('size-4.5')
      await button.setProps({ ui: {}, size: 'sm' })
      expect(loader.classes()).toContain('size-4')
      expect(loader.classes()).not.toContain('size-7')
    } finally {
      button.unmount()
    }
  })
})
