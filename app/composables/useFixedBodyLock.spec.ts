import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'

import { isFixedBodyLocked, useFixedBodyLock } from './useFixedBodyLock'

function setScroll(x: number, y: number) {
  Object.defineProperty(window, 'scrollX', { configurable: true, value: x })
  Object.defineProperty(window, 'scrollY', { configurable: true, value: y })
}

describe('useFixedBodyLock', () => {
  let scrollTo: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    document.body.removeAttribute('style')
    setScroll(0, 0)
    scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  })

  afterEach(() => {
    scrollTo.mockRestore()
  })

  it('pins the body at the scroll position and puts the page back on unlock', () => {
    setScroll(12, 480)
    const isActive = ref(false)
    const scope = effectScope()
    scope.run(() => useFixedBodyLock(isActive))

    isActive.value = true
    expect(document.body.style.position).toBe('fixed')
    expect(document.body.style.top).toBe('-480px')
    expect(isFixedBodyLocked.value).toBe(true)

    isActive.value = false
    expect(document.body.style.position).toBe('')
    expect(document.body.style.top).toBe('')
    expect(scrollTo).toHaveBeenCalledWith({ left: 12, top: 480, behavior: 'instant' })

    scope.stop()
  })

  it('restores inline styles the body had before, priorities included', () => {
    document.body.style.setProperty('position', 'relative', 'important')
    document.body.style.setProperty('top', '3px')
    const scope = effectScope()
    scope.run(() => useFixedBodyLock(() => true))

    expect(document.body.style.position).toBe('fixed')

    scope.stop()
    expect(document.body.style.getPropertyValue('position')).toBe('relative')
    expect(document.body.style.getPropertyPriority('position')).toBe('important')
    expect(document.body.style.top).toBe('3px')
    expect(document.body.style.left).toBe('')
  })

  it('locks once for several holders and unlocks with the last one', () => {
    setScroll(0, 200)
    const first = effectScope()
    const second = effectScope()
    first.run(() => useFixedBodyLock(() => true))
    setScroll(0, 0) // The pinned page reads 0
    second.run(() => useFixedBodyLock(() => true))

    expect(document.body.style.top).toBe('-200px')

    first.stop()
    expect(document.body.style.position).toBe('fixed')
    expect(scrollTo).not.toHaveBeenCalled()

    second.stop()
    expect(document.body.style.position).toBe('')
    expect(scrollTo).toHaveBeenCalledWith({ left: 0, top: 200, behavior: 'instant' })
  })

  it('leaves the scroll to the router after a navigation', async () => {
    setScroll(0, 300)
    const scope = effectScope()
    scope.run(() => useFixedBodyLock(() => true))

    history.pushState({}, '', '/another-page')
    scope.stop()
    await nextTick()

    expect(document.body.style.position).toBe('')
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('never writes a negative offset (iOS rubber-band)', () => {
    setScroll(0, -40)
    const scope = effectScope()
    scope.run(() => useFixedBodyLock(() => true))

    expect(document.body.style.top).toBe('0px')

    scope.stop()
  })
})
