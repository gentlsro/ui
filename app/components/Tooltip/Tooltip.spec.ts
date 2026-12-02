import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, nextTick } from 'vue'
import type { App } from 'vue'

import Tooltip from './Tooltip.vue'
import TooltipHost from './TooltipHost.vue'
import { createTooltipHost, tooltipHostKey } from './composables/useTooltipHost'

const Fixture = defineComponent({
  props: {
    mode: {
      type: String as () => 'hover' | 'click',
      default: 'hover',
    },
  },
  components: { Tooltip, TooltipHost },
  template: `
    <div>
      <TooltipHost />
      <button type="button">
        Action
        <Tooltip :content="{ title: 'Help' }" :mode />
      </button>
    </div>
  `,
})

const tooltipHostPlugin = {
  install(app: App) {
    app.provide(tooltipHostKey, createTooltipHost())
  },
}

const mountOptions = {
  attachTo: document.body,
  global: { plugins: [tooltipHostPlugin] },
}

describe('tooltip', () => {
  afterEach(() => {
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('hides a hover tooltip on press and keeps it hidden until the pointer leaves', async () => {
    vi.useFakeTimers()
    const wrapper = mount(Fixture, mountOptions)
    const button = wrapper.get('button')

    await nextTick()
    await nextTick()

    await button.trigger('pointerenter', { pointerType: 'mouse' })
    // Default open delay is 300ms
    vi.advanceTimersByTime(299)
    await nextTick()
    expect(document.body.querySelector('[role="tooltip"]')).toBeNull()
    vi.advanceTimersByTime(1)
    await nextTick()
    expect(document.body.querySelector('[role="tooltip"]')).not.toBeNull()

    // A press (e.g. opening a menu) must not leave the bubble covering what it opened
    await button.trigger('pointerdown', { pointerType: 'mouse' })
    await button.trigger('focus')
    await button.trigger('pointerup', { pointerType: 'mouse' })
    await button.trigger('click', { detail: 1 })
    vi.advanceTimersByTime(1000)
    await nextTick()
    expect(document.body.querySelector('[role="tooltip"]')).toBeNull()

    await button.trigger('pointerleave', { pointerType: 'mouse' })
    await button.trigger('pointerenter', { pointerType: 'mouse' })
    vi.advanceTimersByTime(300)
    await nextTick()
    expect(document.body.querySelector('[role="tooltip"]')).not.toBeNull()
    wrapper.unmount()
  })

  it('never opens a hover tooltip from a tap', async () => {
    vi.useFakeTimers()
    const wrapper = mount(Fixture, mountOptions)
    const button = wrapper.get('button')

    await nextTick()
    await nextTick()

    // Browser order for a tap: pointer events, leave on lift, then compat mouse events, focus, click
    await button.trigger('pointerenter', { pointerType: 'touch' })
    await button.trigger('pointerdown', { pointerType: 'touch' })
    await button.trigger('pointerup', { pointerType: 'touch' })
    await button.trigger('pointerleave', { pointerType: 'touch' })
    await button.trigger('mouseenter')
    await button.trigger('focus')
    await button.trigger('click', { detail: 1 })
    vi.advanceTimersByTime(1000)
    await nextTick()

    expect(document.body.querySelector('[role="tooltip"]')).toBeNull()
    wrapper.unmount()
  })

  it('toggles a click tooltip on pointer clicks', async () => {
    const wrapper = mount(Fixture, {
      ...mountOptions,
      props: { mode: 'click' },
    })
    const button = wrapper.get('button')

    await nextTick()
    await nextTick()

    await button.trigger('pointerdown')
    await button.trigger('focus')
    await button.trigger('pointerup')
    await button.trigger('click', { detail: 1 })
    await nextTick()

    expect(document.body.querySelector('[role="tooltip"]')).not.toBeNull()

    await button.trigger('pointerdown')
    await button.trigger('click', { detail: 1 })
    await nextTick()

    expect(document.body.querySelector('[role="tooltip"]')).toBeNull()
    wrapper.unmount()
  })

  it('keeps focus and keyboard behavior in click mode', async () => {
    const wrapper = mount(Fixture, {
      ...mountOptions,
      props: { mode: 'click' },
    })
    const button = wrapper.get('button')

    await nextTick()
    await nextTick()

    await button.trigger('focus')
    await button.trigger('click', { detail: 0 })
    await nextTick()

    expect(document.body.querySelector('[role="tooltip"]')).not.toBeNull()
    wrapper.unmount()
  })
})

describe('tooltip host', () => {
  afterEach(() => {
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('renders a single bubble shared across many tooltips', async () => {
    const Many = defineComponent({
      components: { Tooltip, TooltipHost },
      template: `
        <div>
          <TooltipHost />
          <button v-for="i in 20" :key="i" type="button" :data-i="i">
            Action {{ i }}
            <Tooltip :content="{ title: 'Help ' + i }" />
          </button>
        </div>
      `,
    })

    vi.useFakeTimers()
    const wrapper = mount(Many, mountOptions)
    const buttons = wrapper.findAll('button')

    await nextTick()
    await nextTick()

    expect(document.body.querySelectorAll('[role="tooltip"]')).toHaveLength(0)

    await buttons[0]!.trigger('pointerenter', { pointerType: 'mouse' })
    // Default open delay is 300ms
    vi.advanceTimersByTime(299)
    await nextTick()
    expect(document.body.querySelector('[role="tooltip"]')).toBeNull()
    vi.advanceTimersByTime(1)
    await nextTick()
    await buttons[0]!.trigger('pointerleave', { pointerType: 'mouse' })
    await buttons[1]!.trigger('pointerenter', { pointerType: 'mouse' })
    await nextTick()

    const bubbles = document.body.querySelectorAll('[role="tooltip"]')
    expect(bubbles).toHaveLength(1)
    expect(bubbles[0]!.textContent).toContain('Help 2')
    wrapper.unmount()
  })

  const Pair = defineComponent({
    components: { Tooltip, TooltipHost },
    template: `
      <div>
        <TooltipHost />
        <button type="button">A<Tooltip :content="{ title: 'Help A' }" /></button>
        <button type="button">B<Tooltip :content="{ title: 'Help B' }" /></button>
      </div>
    `,
  })

  async function openFirstThenCross(gapMs: number) {
    vi.useFakeTimers()
    const wrapper = mount(Pair, mountOptions)
    const [a, b] = wrapper.findAll('button')

    await nextTick()
    await nextTick()

    await a!.trigger('pointerenter', { pointerType: 'mouse' })
    vi.advanceTimersByTime(300)
    await nextTick()
    expect(document.body.querySelector('[role="tooltip"]')?.textContent).toContain('Help A')

    // Crossing the gap: the bubble closes at once (no hide delay)
    await a!.trigger('pointerleave', { pointerType: 'mouse' })
    vi.advanceTimersByTime(0)
    await nextTick()
    expect(document.body.querySelector('[role="tooltip"]')).toBeNull()

    vi.advanceTimersByTime(gapMs)
    await b!.trigger('pointerenter', { pointerType: 'mouse' })
    await nextTick()

    return wrapper
  }

  it('opens the next tooltip at once when the pointer crosses a gap quickly', async () => {
    const wrapper = await openFirstThenCross(200)

    expect(document.body.querySelector('[role="tooltip"]')?.textContent).toContain('Help B')
    wrapper.unmount()
  })

  it('waits for the open delay again after the pointer rests outside', async () => {
    const wrapper = await openFirstThenCross(400)

    expect(document.body.querySelector('[role="tooltip"]')).toBeNull()
    vi.advanceTimersByTime(300)
    await nextTick()
    expect(document.body.querySelector('[role="tooltip"]')?.textContent).toContain('Help B')
    wrapper.unmount()
  })
})
