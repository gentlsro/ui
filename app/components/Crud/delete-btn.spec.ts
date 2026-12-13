import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import CrudBtnDelete from './CrudBtnDelete.vue'
import DeleteBtn from './DeleteBtn.vue'

describe('delete button', () => {
  it('names the icon-only trigger and prevents immediate deletion while loading', async () => {
    const wrapper = await mountSuspended(DeleteBtn, { props: { noConfirm: true, loading: true } })

    try {
      const button = wrapper.get('button')
      expect(button.attributes('aria-label')).toBe('Delete')
      expect(button.find('[data-slot="label"]').exists()).toBe(false)
      await button.trigger('click')
      expect(wrapper.emitted('delete')).toBeUndefined()
      await wrapper.setProps({ loading: false })
      await button.trigger('click')
      expect(wrapper.emitted('delete')).toHaveLength(1)
    } finally {
      wrapper.unmount()
    }
  })

  it('keeps the existing CrudBtnDelete label and event', async () => {
    const wrapper = await mountSuspended(CrudBtnDelete, { props: { noConfirm: true } })

    try {
      expect(wrapper.get('[data-slot="label"]').text()).toBe('Delete')
      await wrapper.get('button').trigger('click')
      expect(wrapper.emitted('delete')).toHaveLength(1)
    } finally {
      wrapper.unmount()
    }
  })
})
