import { afterEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'

import { useLayer } from '../../../composables/useLayer'
import List from '../List.vue'

const items = [{ id: 1, label: 'One' }, { id: 2, label: 'Two' }]

/** An open overlay of the layer stack; `closed` collects the ones `$hide()` closes */
function createOverlay(type: 'menu' | 'dialog', closed: string[]) {
  return defineComponent({
    setup(_, { slots }) {
      const el = ref<HTMLElement>()
      useLayer({ el: () => el.value, onDismiss: () => {}, hideable: { type, hide: () => closed.push(type) } })

      return () => h('div', { ref: el, class: 'floating-element' }, slots.default?.())
    },
  })
}

/** Presses Tab in the search of a List inside the `overlays`, outermost first */
async function pressTab(overlays: ('menu' | 'dialog')[], init?: KeyboardEventInit) {
  const closed: string[] = []
  const components = overlays.map(type => createOverlay(type, closed))
  const renderList = () => h(List, { items, itemKey: 'id', itemLabel: 'label' })

  const wrapper = await mountSuspended({
    render: () => components.reduceRight((render, component) => () => h(component, null, render), renderList)(),
  }, { attachTo: document.body })
  await flushPromises()

  const input = wrapper.get<HTMLInputElement>('input').element
  input.focus()
  await nextTick()

  const ev = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true, ...init })
  input.dispatchEvent(ev)
  await nextTick()
  wrapper.unmount()

  return { closed, isPrevented: ev.defaultPrevented }
}

describe('list keyboard: Tab', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it.each([false, true])('keeps the dialog it is in open (shift: %s)', async shiftKey => {
    expect(await pressTab(['dialog'], { shiftKey })).toEqual({ closed: [], isPrevented: false })
  })

  it.each([false, true])('closes the menu it is in (shift: %s)', async shiftKey => {
    expect(await pressTab(['menu'], { shiftKey })).toEqual({ closed: ['menu'], isPrevented: false })
  })

  it('closes only the menu when that is inside a dialog', async () => {
    expect((await pressTab(['dialog', 'menu'])).closed).toEqual(['menu'])
  })
})
