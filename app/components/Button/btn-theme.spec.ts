import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import Btn from './Btn.vue'

describe('btn theme overrides', () => {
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
