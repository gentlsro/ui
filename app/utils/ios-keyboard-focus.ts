const HOLDER_ID = 'ios-keyboard-focus-holder'

function isIos() {
  return /iP(?:ad|hone|od)/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

function getHolder() {
  return document.getElementById(HOLDER_ID) as HTMLInputElement | null
}

/**
 * iOS only shows the software keyboard when `focus()` happens in the same
 * user-gesture turn. Autofocus often runs later (mount + setTimeout), so we
 * park focus on a hidden input during the tap and transfer it afterward.
 */
export function retainIosKeyboardFocus() {
  if (!import.meta.client || !isIos()) {
    return
  }

  let holder = getHolder()

  if (!holder) {
    holder = document.createElement('input')
    holder.id = HOLDER_ID
    holder.type = 'text'
    holder.tabIndex = -1
    holder.autocomplete = 'off'
    holder.setAttribute('aria-hidden', 'true')
    holder.style.cssText = 'position:fixed;left:0;top:0;opacity:0;height:0;width:0;font-size:16px;border:0;padding:0;pointer-events:none;'
    // Whoever takes the focus from it (an input's `focus`, or a modal dialog's own focusing of its first control)
    // ends its job: it leaves the page a task later, unless it got the focus back meanwhile
    holder.addEventListener('blur', () => {
      setTimeout(() => {
        if (document.activeElement !== getHolder()) {
          releaseIosKeyboardFocus()
        }
      })
    })
  }

  // Focus cannot move outside an open modal dialog, so the holder sits in it
  const host = getLayerHostEl(document.activeElement)

  if (holder.parentElement !== host) {
    host.appendChild(holder)
  }

  holder.focus()
}

export function releaseIosKeyboardFocus() {
  getHolder()?.remove()
}

export function isIosKeyboardFocusHolder(el?: Element | null) {
  return el?.id === HOLDER_ID
}
