import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { h, nextTick } from 'vue'

import List from '../List.vue'

const items = [{ id: 1, label: 'One' }, { id: 2, label: 'Two' }]

/**
 * Mounts a List with a button inside of a floating element
 */
async function mountList(floatingClass: string) {
  const hide = vi.fn()
  const select = vi.fn()

  const wrapper = await mountSuspended({
    render: () => h('div', { class: `floating-element ${floatingClass}`, ref: el => el && Object.assign(el, { hide }) }, [
      h(List, {
        items,
        'itemKey': 'id',
        'itemLabel': 'label',
        'selectionConfig': { enabled: true },
        'onSelect:item': select,
      }, { above: () => h('button', { type: 'button', class: 'action' }, 'Action') }),
    ]),
  }, { attachTo: document.body })
  await flushPromises()

  async function press(selector: string, init: KeyboardEventInit) {
    const el = wrapper.get<HTMLElement>(selector).element
    el.focus()
    await nextTick()

    const ev = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
    el.dispatchEvent(ev)
    await nextTick()

    return ev
  }

  return { wrapper, hide, press, select }
}

describe('list keyboard', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('closes the menu it is in on Tab', async () => {
    const { hide, press } = await mountList('menu')
    const ev = await press('input', { key: 'Tab' })

    expect(hide).toHaveBeenCalledOnce()
    expect(ev.defaultPrevented).toBe(false)
  })

  it('keeps the dialog it is in open on Tab', async () => {
    const { hide, press } = await mountList('dialog__wrapper')
    const ev = await press('input', { key: 'Tab' })

    expect(hide).not.toHaveBeenCalled()
    expect(ev.defaultPrevented).toBe(false)
  })

  it('leaves Enter to a focused button', async () => {
    const { press, select } = await mountList('dialog__wrapper')

    await press('input', { key: 'ArrowDown' })
    const ev = await press('.action', { key: 'Enter' })

    expect(ev.defaultPrevented).toBe(false)
    expect(select).not.toHaveBeenCalled()
  })

  it('selects the highlighted item on Enter in the search', async () => {
    const { press, select } = await mountList('dialog__wrapper')

    await press('input', { key: 'ArrowDown' })
    const ev = await press('input', { key: 'Enter' })

    expect(ev.defaultPrevented).toBe(true)
    expect(select).toHaveBeenCalledOnce()
  })
})
