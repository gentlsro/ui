type PaddingProp = 'padding-left' | 'padding-right'

type CompensatedElement = {
  el: HTMLElement
  prop: PaddingProp
  prevValue: string
  prevPriority: string
}

let lockCount = 0
let startY = 0
let startScrollTop = 0
let scrollEl: HTMLElement | null = null
let compensatedElements: CompensatedElement[] = []

function getVerticalScrollbarWidth(el: HTMLElement) {
  const style = getComputedStyle(el)
  const borderLeft = Number.parseFloat(style.borderLeftWidth) || 0
  const borderRight = Number.parseFloat(style.borderRightWidth) || 0

  return Math.max(0, Math.round(el.offsetWidth - el.clientWidth - borderLeft - borderRight))
}

function compensateScrollbar(el: HTMLElement, scrollbarWidth: number) {
  if (scrollbarWidth <= 0) {
    return
  }

  const style = getComputedStyle(el)
  const prop: PaddingProp = style.direction === 'rtl' ? 'padding-left' : 'padding-right'
  const computedPadding = Number.parseFloat(style.getPropertyValue(prop)) || 0

  compensatedElements.push({
    el,
    prop,
    prevValue: el.style.getPropertyValue(prop),
    prevPriority: el.style.getPropertyPriority(prop),
  })

  el.style.setProperty(prop, `${computedPadding + scrollbarWidth}px`, 'important')
}

function applyScrollbarCompensation() {
  const rootEl = document.documentElement
  const rootScrollbarWidth = Math.max(0, Math.round(window.innerWidth - rootEl.clientWidth))

  if (rootScrollbarWidth > 0) {
    compensateScrollbar(rootEl, rootScrollbarWidth)
    rootEl.style.setProperty('--dialog-scroll-lock-gutter', `${rootScrollbarWidth}px`)
  } else if (document.body) {
    const bodyScrollbarWidth = getVerticalScrollbarWidth(document.body)

    if (bodyScrollbarWidth > 0) {
      compensateScrollbar(document.body, bodyScrollbarWidth)
    }
  }

  const innerScrollers = document.querySelectorAll<HTMLElement>('.page-wrapper, .page-wrapper__content')

  innerScrollers.forEach(el => {
    const scrollbarWidth = getVerticalScrollbarWidth(el)

    if (scrollbarWidth > 0) {
      compensateScrollbar(el, scrollbarWidth)
    }
  })
}

function clearScrollbarCompensation() {
  document.documentElement.style.removeProperty('--dialog-scroll-lock-gutter')

  for (const { el, prop, prevValue, prevPriority } of compensatedElements) {
    if (prevValue) {
      el.style.setProperty(prop, prevValue, prevPriority)
    } else {
      el.style.removeProperty(prop)
    }
  }

  compensatedElements = []
}

function isIos() {
  return /iP(?:ad|hone|od)/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

function findDialogScroller(target: EventTarget | null) {
  let el = target instanceof HTMLElement ? target : null

  while (el) {
    if (el.closest('.dialog')) {
      const { overflowY } = getComputedStyle(el)
      const canScroll = (overflowY === 'auto' || overflowY === 'scroll')
        && el.scrollHeight > el.clientHeight

      if (canScroll) {
        return el
      }
    }

    el = el.parentElement
  }

  return null
}

function onTouchStart(ev: TouchEvent) {
  scrollEl = findDialogScroller(ev.target)
  startY = ev.touches[0]?.clientY ?? 0
  startScrollTop = scrollEl?.scrollTop ?? 0
}

function isTextInputFocused() {
  const el = document.activeElement

  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement
}

function onTouchMove(ev: TouchEvent) {
  if (!scrollEl) {
    ev.preventDefault()

    return
  }

  const currentY = ev.touches[0]?.clientY ?? startY
  const deltaY = currentY - startY
  const atTop = scrollEl.scrollTop <= 0
  const atBottom = scrollEl.scrollTop + scrollEl.clientHeight >= scrollEl.scrollHeight - 1
  const preventAtEdge = (deltaY > 0 && atTop) || (deltaY < 0 && atBottom)
  const inputFocused = isTextInputFocused()

  // A focused field makes iOS pan the visual viewport instead of overflow.
  // Only hijack in that case so TimeInput wheels keep native momentum.
  if (inputFocused) {
    ev.preventDefault()
    scrollEl.scrollTop = startScrollTop + (startY - currentY)
  } else if (preventAtEdge) {
    ev.preventDefault()
  }
}

function onTouchEnd() {
  scrollEl = null
}

function addIosTouchLock() {
  if (!isIos()) {
    return
  }

  document.addEventListener('touchstart', onTouchStart, { capture: true, passive: true })
  document.addEventListener('touchmove', onTouchMove, { capture: true, passive: false })
  document.addEventListener('touchend', onTouchEnd, { capture: true, passive: true })
}

function removeIosTouchLock() {
  document.removeEventListener('touchstart', onTouchStart, true)
  document.removeEventListener('touchmove', onTouchMove, true)
  document.removeEventListener('touchend', onTouchEnd, true)
  scrollEl = null
}

export function lockDialogBackgroundScroll() {
  if (!import.meta.client) {
    return
  }

  lockCount++

  if (lockCount === 1) {
    applyScrollbarCompensation()
    document.documentElement.classList.add('is-dialog-open')
    addIosTouchLock()
  }
}

export function unlockDialogBackgroundScroll() {
  if (!import.meta.client) {
    return
  }

  lockCount = Math.max(0, lockCount - 1)

  if (lockCount === 0) {
    document.documentElement.classList.remove('is-dialog-open')
    clearScrollbarCompensation()
    removeIosTouchLock()
  }
}
