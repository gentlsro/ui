import { mountSuspended } from '@nuxt/test-utils/runtime'
import { h } from 'vue'
import { expect, it, onTestFinished, vi } from 'vitest'

import Banner from './Banner.vue'

async function mountBanner(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
  const wrapper = await mountSuspended(Banner, {
    props: { dismissable: true, noTransition: true, ...props } as any,
    attrs,
    // (the banner is gone after its transition)
    global: { stubs: { transition: false } },
    slots: { default: () => [h('span', { class: 'text' }, 'Saved. '), h('a', { href: '#undo' }, [h('b', 'Undo')])] },
  })
  onTestFinished(() => wrapper.unmount())

  return wrapper
}

it('stays open when a link inside it is clicked, and closes on a click beside it', async () => {
  const wrapper = await mountBanner()

  await wrapper.get('a b').trigger('click')
  expect(wrapper.emitted('update:modelValue')).toBeUndefined()

  await wrapper.get('.text').trigger('click')
  expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
})

it('closes with a named button, once', async () => {
  const wrapper = await mountBanner()

  const button = wrapper.get('button')
  expect(button.attributes('aria-label')).toBeTruthy()
  await button.trigger('click')
  expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
  await vi.waitFor(() => expect(wrapper.emitted('dismiss')).toHaveLength(1))
})

it('closes on a click when the banner itself can take the focus', async () => {
  const wrapper = await mountBanner({}, { tabindex: 0 })

  await wrapper.get('.text').trigger('click')
  expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
})

it.each([
  ['error', undefined, 'alert'],
  ['warning', undefined, 'alert'],
  ['success', undefined, 'status'],
  ['error', 'note', 'note'],
])('is announced: %s with role %s', async (variant, role, expected) => {
  const wrapper = await mountBanner({ variant }, role ? { role } : {})

  expect(wrapper.get('.banner').attributes('role')).toBe(expected)
})
