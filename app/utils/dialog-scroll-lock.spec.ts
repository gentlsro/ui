import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  lockDialogBackgroundScroll,
  unlockDialogBackgroundScroll,
} from './dialog-scroll-lock'

function setBoxMetrics(el: HTMLElement, { offsetWidth, clientWidth }: { offsetWidth: number, clientWidth: number }) {
  Object.defineProperty(el, 'offsetWidth', { configurable: true, value: offsetWidth })
  Object.defineProperty(el, 'clientWidth', { configurable: true, value: clientWidth })
}

describe('dialog-scroll-lock', () => {
  const originalInnerWidth = window.innerWidth
  const originalRootClientWidth = Object.getOwnPropertyDescriptor(document.documentElement, 'clientWidth')

  beforeEach(() => {
    document.body.innerHTML = ''
    document.documentElement.className = ''
    document.documentElement.removeAttribute('style')
    document.documentElement.removeAttribute('dir')
    document.body.removeAttribute('style')

    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1200 })
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 1200 })
  })

  afterEach(() => {
    // Ensure lockCount is reset even if a test fails mid-lock
    unlockDialogBackgroundScroll()
    unlockDialogBackgroundScroll()
    unlockDialogBackgroundScroll()

    Object.defineProperty(window, 'innerWidth', { configurable: true, value: originalInnerWidth })

    if (originalRootClientWidth) {
      Object.defineProperty(document.documentElement, 'clientWidth', originalRootClientWidth)
    } else {
      delete (document.documentElement as unknown as Record<string, unknown>).clientWidth
    }

    vi.restoreAllMocks()
  })

  it('does not add compensation when no scrollbar is visible', () => {
    const content = document.createElement('div')
    content.className = 'page-wrapper__content'
    setBoxMetrics(content, { offsetWidth: 1200, clientWidth: 1200 })
    document.body.appendChild(content)

    lockDialogBackgroundScroll()

    expect(document.documentElement.classList.contains('is-dialog-open')).toBe(true)
    expect(document.documentElement.style.getPropertyValue('padding-right')).toBe('')
    expect(document.documentElement.style.getPropertyValue('--dialog-scroll-lock-gutter')).toBe('')
    expect(content.style.getPropertyValue('padding-right')).toBe('')

    unlockDialogBackgroundScroll()

    expect(document.documentElement.classList.contains('is-dialog-open')).toBe(false)
  })

  it('compensates root scrollbar width and restores original inline styles on unlock', () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1200 })
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 1185 })
    document.documentElement.style.setProperty('padding-right', '4px')

    lockDialogBackgroundScroll()

    expect(document.documentElement.classList.contains('is-dialog-open')).toBe(true)
    expect(document.documentElement.style.getPropertyValue('padding-right')).toBe('19px')
    expect(document.documentElement.style.getPropertyPriority('padding-right')).toBe('important')
    expect(document.documentElement.style.getPropertyValue('--dialog-scroll-lock-gutter')).toBe('15px')

    unlockDialogBackgroundScroll()

    expect(document.documentElement.classList.contains('is-dialog-open')).toBe(false)
    expect(document.documentElement.style.getPropertyValue('padding-right')).toBe('4px')
    expect(document.documentElement.style.getPropertyPriority('padding-right')).toBe('')
    expect(document.documentElement.style.getPropertyValue('--dialog-scroll-lock-gutter')).toBe('')
  })

  it('compensates inner page-wrapper__content scrollbars while accounting for borders and existing padding', () => {
    const content = document.createElement('div')
    content.className = 'page-wrapper__content'
    content.style.paddingRight = '16px'
    content.style.borderLeftWidth = '1px'
    content.style.borderRightWidth = '1px'
    // 1000 - 983 - 1 - 1 = 15px scrollbar
    setBoxMetrics(content, { offsetWidth: 1000, clientWidth: 983 })
    document.body.appendChild(content)

    lockDialogBackgroundScroll()

    expect(content.style.getPropertyValue('padding-right')).toBe('31px')
    expect(content.style.getPropertyPriority('padding-right')).toBe('important')
    expect(document.documentElement.style.getPropertyValue('--dialog-scroll-lock-gutter')).toBe('')

    unlockDialogBackgroundScroll()

    expect(content.style.getPropertyValue('padding-right')).toBe('16px')
    expect(content.style.getPropertyPriority('padding-right')).toBe('')
  })

  it('compensates padding-left in RTL containers', () => {
    const content = document.createElement('div')
    content.className = 'page-wrapper__content'
    content.style.direction = 'rtl'
    setBoxMetrics(content, { offsetWidth: 1000, clientWidth: 985 })
    document.body.appendChild(content)

    lockDialogBackgroundScroll()

    expect(content.style.getPropertyValue('padding-left')).toBe('15px')
    expect(content.style.getPropertyValue('padding-right')).toBe('')

    unlockDialogBackgroundScroll()

    expect(content.style.getPropertyValue('padding-left')).toBe('')
  })

  it('keeps compensation active across nested dialogs until the last one unlocks', () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1200 })
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 1185 })

    lockDialogBackgroundScroll()
    // Simulate scrollbar disappearing while locked
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 1200 })
    lockDialogBackgroundScroll()

    expect(document.documentElement.style.getPropertyValue('padding-right')).toBe('15px')
    expect(document.documentElement.style.getPropertyValue('--dialog-scroll-lock-gutter')).toBe('15px')

    unlockDialogBackgroundScroll()

    expect(document.documentElement.classList.contains('is-dialog-open')).toBe(true)
    expect(document.documentElement.style.getPropertyValue('padding-right')).toBe('15px')

    unlockDialogBackgroundScroll()

    expect(document.documentElement.classList.contains('is-dialog-open')).toBe(false)
    expect(document.documentElement.style.getPropertyValue('padding-right')).toBe('')
    expect(document.documentElement.style.getPropertyValue('--dialog-scroll-lock-gutter')).toBe('')
  })
})
