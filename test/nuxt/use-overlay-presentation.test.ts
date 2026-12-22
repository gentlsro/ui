import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { useOverlayPresentation } from '../../app/composables/useOverlayPresentation'
import type { UseOverlayPresentationOptions } from '../../app/composables/useOverlayPresentation'
import { isContentSizedFrame } from '../../app/utils/content-sized-frame'

function mockViewport() {
  const size = { width: 1280, height: 800 }
  const readWidth = vi.fn(() => size.width)
  const viewport = Object.defineProperties(new EventTarget(), {
    width: { get: readWidth },
    height: { get: () => size.height },
  })

  vi.stubGlobal('visualViewport', viewport)
  onTestFinished(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  return { size, viewport, readWidth }
}

async function mountConsumer(options: UseOverlayPresentationOptions = {}) {
  let api!: ReturnType<typeof useOverlayPresentation>
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      api = useOverlayPresentation(options)

      return () => h('div', api.presentation.value)
    },
  }))

  onTestFinished(() => wrapper.unmount())

  return { wrapper, api }
}

describe('useOverlayPresentation', () => {
  it('shares one measurement and resize listener pair until the last overlay unmounts', async () => {
    const { size, viewport, readWidth } = mockViewport()
    const add = vi.spyOn(viewport, 'addEventListener')
    const remove = vi.spyOn(viewport, 'removeEventListener')
    const windowAdd = vi.spyOn(window, 'addEventListener')
    const windowRemove = vi.spyOn(window, 'removeEventListener')
    const combobox = await mountConsumer({ kind: 'combobox' })
    const menu = await mountConsumer({ kind: 'menu' })

    expect(readWidth).toHaveBeenCalledOnce()
    expect(add).toHaveBeenCalledOnce()
    expect(windowAdd.mock.calls.filter(([event]) => String(event) === 'resize')).toHaveLength(1)
    expect(combobox.api.presentation.value).toBe('popover')
    expect(menu.api.presentation.value).toBe('popover')

    size.width = 390
    viewport.dispatchEvent(new Event('resize'))
    expect(combobox.api.presentation.value).toBe('sheet')
    expect(menu.api.presentation.value).toBe('dialog')

    combobox.wrapper.unmount()
    expect(remove).not.toHaveBeenCalled()
    size.width = 1280
    window.dispatchEvent(new Event('resize'))
    expect(menu.api.presentation.value).toBe('popover')

    menu.wrapper.unmount()
    expect(remove).toHaveBeenCalledOnce()
    expect(windowRemove.mock.calls.filter(([event]) => String(event) === 'resize')).toHaveLength(1)
    size.width = 390
    const next = await mountConsumer({ kind: 'combobox' })
    expect(next.api.presentation.value).toBe('sheet')
  })

  it('goes by the screen in a frame sized to its content', async () => {
    const { size } = mockViewport()
    size.width = 350
    size.height = 100
    vi.stubGlobal('screen', { width: 1440, height: 900 })
    onTestFinished(() => {
      isContentSizedFrame.value = false
    })
    const { api } = await mountConsumer({ kind: 'combobox' })
    expect(api.presentation.value).toBe('sheet')

    isContentSizedFrame.value = true
    expect(api.presentation.value).toBe('popover')

    vi.stubGlobal('screen', { width: 390, height: 844 })
    window.dispatchEvent(new Event('resize'))
    expect(api.presentation.value).toBe('sheet')
  })

  it('measures at open and keeps the chosen presentation through keyboard resizes', async () => {
    const { size, viewport } = mockViewport()
    const isOpen = ref(false)
    const { api } = await mountConsumer({ kind: 'combobox', isOpen, minPopoverHeight: 720 })
    expect(api.presentation.value).toBe('popover')

    // Open before the browser delivers the resize event.
    size.height = 650
    isOpen.value = true
    expect(api.presentation.value).toBe('sheet')

    size.height = 900
    viewport.dispatchEvent(new Event('resize'))
    expect(api.livePresentation.value).toBe('popover')
    expect(api.presentation.value).toBe('sheet')
    isOpen.value = false
    expect(api.presentation.value).toBe('popover')
  })

  it('renders the compact fallback without measuring on the server', async () => {
    const { readWidth } = mockViewport()
    const Component = defineComponent({
      setup() {
        const { presentation } = useOverlayPresentation({ kind: 'combobox' })

        return () => h('div', presentation.value)
      },
    })

    expect(await renderToString(h(Component))).toContain('sheet')
    expect(readWidth).not.toHaveBeenCalled()
  })
})
