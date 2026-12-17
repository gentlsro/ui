import type { MaybeRefOrGetter } from 'vue'

// Pins the page with a fixed `<body>` (offset by the scroll position) while `isActive` is true, then puts the
// page back where it was. Unlike an `overflow: hidden` lock, the document then has no scroll position left, so
// Chrome on Android has nothing to pan when it brings a focused field above the virtual keyboard: a bottom sheet
// with a search no longer jumps while the keyboard opens.
// Shared between callers: the body is locked once, for as long as any of them is active.

type LockedProp = 'position' | 'top' | 'left' | 'right'

const LOCKED_PROPS: LockedProp[] = ['position', 'top', 'left', 'right']

let holders = 0
let locked: {
  scrollX: number
  scrollY: number
  href: string
  previous: Array<{ prop: LockedProp, value: string, priority: string }>
} | undefined

// True from the lock until the page is scrolled back after the unlock. While true, `window.scrollY` reads 0 (or
// jumps back to the old position): code that follows the window's scroll (a hide-on-scroll header) should ignore it.
const isLockedState = ref(false)
let unlockFrame = 0

export const isFixedBodyLocked = readonly(isLockedState)

function lock() {
  holders += 1

  if (holders > 1) {
    return
  }

  cancelAnimationFrame(unlockFrame)
  isLockedState.value = true

  const style = document.body.style

  locked = {
    scrollX: window.scrollX,
    scrollY: Math.max(0, window.scrollY),
    href: window.location.href,
    previous: LOCKED_PROPS.map(prop => ({
      prop,
      value: style.getPropertyValue(prop),
      priority: style.getPropertyPriority(prop),
    })),
  }

  style.setProperty('position', 'fixed')
  style.setProperty('top', `-${locked.scrollY}px`)
  style.setProperty('left', '0')
  style.setProperty('right', '0')
}

function unlock() {
  if (!holders) {
    return
  }

  holders -= 1

  if (holders || !locked) {
    return
  }

  const { scrollX, scrollY, href, previous } = locked
  const style = document.body.style
  locked = undefined

  for (const { prop, value, priority } of previous) {
    if (value) {
      style.setProperty(prop, value, priority)
    } else {
      style.removeProperty(prop)
    }
  }

  // After a navigation (an option that is a link), the new page's scroll belongs to the router
  if (window.location.href === href) {
    window.scrollTo({ left: scrollX, top: scrollY, behavior: 'instant' })
  }

  // The scroll event of the restore comes before the next frame
  unlockFrame = requestAnimationFrame(() => {
    isLockedState.value = false
  })
}

export function useFixedBodyLock(isActive: MaybeRefOrGetter<boolean>) {
  if (!import.meta.client) {
    return
  }

  let isLocked = false

  const sync = (next: boolean) => {
    if (next === isLocked) {
      return
    }

    isLocked = next
    next ? lock() : unlock()
  }

  watch(() => !!toValue(isActive), sync, { immediate: true, flush: 'sync' })
  onScopeDispose(() => sync(false))
}
