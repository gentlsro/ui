import { bindHold } from '@ui-sdk/core'

const ATTRIBUTE = 'data-touch-contextmenu'

/**
 * iOS Safari never fires `contextmenu`, so a long press opens no context menu there. This gives `el` one: a touch or
 * pen press held for half a second dispatches a `contextmenu` event at the press, which every `@contextmenu` handler
 * (a Menu with `trigger="contextmenu"`, a Tree node) already handles. Where the browser fires its own (Android), only
 * the first of the two goes through. A nested element bound too handles its own presses. Returns the cleanup
 */
export function bindTouchContextMenu(el: HTMLElement) {
  let isPressed = false
  let hasFired = false

  el.setAttribute(ATTRIBUTE, '')

  function handleNativeContextMenu(event: MouseEvent) {
    if (!event.isTrusted || !isPressed) {
      return
    }

    if (hasFired) {
      event.preventDefault()
      event.stopImmediatePropagation()
    } else {
      hasFired = true
    }
  }

  el.addEventListener('contextmenu', handleNativeContextMenu, { capture: true })

  const unbind = bindHold(el, {
    keys: [],
    onPress: ({ event, input }) => {
      const isOwnPress = (event.target as Element | null)?.closest(`[${ATTRIBUTE}]`) === el

      if ((input !== 'touch' && input !== 'pen') || !isOwnPress) {
        return false
      }

      isPressed = true
      hasFired = false
    },
    onHold: ({ event }) => {
      if (hasFired) {
        return
      }

      hasFired = true
      const { clientX, clientY, screenX, screenY } = event as PointerEvent

      ;(event.target as Element ?? el).dispatchEvent(new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        composed: true,
        button: 2,
        clientX,
        clientY,
        screenX,
        screenY,
        view: window,
      }))
    },
    onEnd: () => {
      isPressed = false
    },
  })

  return () => {
    unbind()
    el.removeEventListener('contextmenu', handleNativeContextMenu, { capture: true })
    el.removeAttribute(ATTRIBUTE)
  }
}
