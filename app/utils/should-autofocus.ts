import { BREAKPOINTS } from '../constants/breakpoints'

// Minimum viewport height on a touch device where an on-screen virtual keyboard (~300–350px)
// still leaves enough vertical room for the active UI, dropdown, or form above it.
// Foldables unfolded (Galaxy Fold, Surface Duo) and phones in landscape have wide width
// but limited height (~350–740px), so automatic focus would bury the UI behind the keyboard.
export const MIN_TOUCH_AUTOFOCUS_HEIGHT = 820

/**
 * Returns true when the current interaction / device is touch-primary (coarse pointer).
 */
export function isTouchPrimary(lastPointerDownType?: PointerEvent['pointerType']): boolean {
  if (!import.meta.client || typeof window === 'undefined') {
    return false
  }

  return lastPointerDownType === 'touch'
    || (lastPointerDownType !== 'mouse' && (window.matchMedia?.('(pointer: coarse)')?.matches ?? false))
}

/**
 * Decides whether a search or form input should autofocus automatically on mount/open.
 *
 * - Desktops / fine-pointer devices (mouse, trackpad, keyboard): always enabled regardless of window size.
 * - Touch devices: suppressed when either width < `sm` (640px) or height < 820px (phones in
 *   portrait/landscape, unfolded foldables like Galaxy Fold / Surface Duo, and compact landscape
 *   tablets), and preserved on tall tablets with ample vertical space.
 */
export function shouldAutofocus(lastPointerDownType?: PointerEvent['pointerType']): boolean {
  if (!import.meta.client || typeof window === 'undefined') {
    return false
  }

  if (!isTouchPrimary(lastPointerDownType)) {
    return true
  }

  const width = window.visualViewport?.width ?? window.innerWidth
  const height = window.visualViewport?.height ?? window.innerHeight

  return width >= BREAKPOINTS.sm && height >= MIN_TOUCH_AUTOFOCUS_HEIGHT
}
