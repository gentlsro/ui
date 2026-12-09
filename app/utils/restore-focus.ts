let isRestoring = false

/**
 * Moves the focus back to the element that had it before an overlay opened (a dialog, a menu). An input that opens
 * its picker on focus checks `isFocusRestore()` in its focus handler: the focus coming back from that picker must
 * not open it again
 */
export function restoreFocus(el: HTMLElement) {
  isRestoring = true

  try {
    el.focus({ preventScroll: true })
  } finally {
    isRestoring = false
  }
}

/** Whether the focus event being handled is `restoreFocus`'s */
export function isFocusRestore() {
  return isRestoring
}
