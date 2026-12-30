import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { nextTick } from 'vue'

import { uiConfig } from '$uiConfig'
import { useLayoutStore } from '../../stores/layout.store'
import PageDrawer from './PageDrawer.vue'

function getWidth(wrapper: Awaited<ReturnType<typeof mountSuspended>>) {
  return (wrapper.get('.page-drawer').element as HTMLElement).style.getPropertyValue('--drawerWidth')
}

describe('page drawer width', () => {
  it('uses the configured width when none is given, also for the page wrapper', async () => {
    const wrapper = await mountSuspended(PageDrawer, { props: { modelValue: true, side: 'left' } })

    expect(getWidth(wrapper)).toBe(`${uiConfig.pageDrawer.props.width}px`)
    expect(useLayoutStore().drawerWidth.left).toBe(uiConfig.pageDrawer.props.width)
  })

  it('prefers a given width and follows its changes', async () => {
    const wrapper = await mountSuspended(PageDrawer, { props: { modelValue: true, width: 350 } })

    expect(getWidth(wrapper)).toBe('350px')

    await wrapper.setProps({ width: 420 })
    await nextTick()

    expect(getWidth(wrapper)).toBe('420px')
  })
})
