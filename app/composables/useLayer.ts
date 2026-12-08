// @vapor-ready: watch + DOM element getters only, no implicit component instance

import { bindLayer } from '@ui-sdk/core'

// Types
import type { LayerDismissReason } from '@ui-sdk/core'

export type ILayerDismissReason = LayerDismissReason

export type ILayerOptions = {
  /**
   * The floating element. It is a layer while it is on the page, so a leave
   * transition keeps its place in the stack until the element is removed.
   */
  el: () => HTMLElement | null | undefined

  /**
   * Escape (when this is the topmost layer) or a press outside this layer and
   * every layer opened above it asks it to close. Only asks: a persistent
   * overlay may stay open.
   */
  onDismiss: (reason: ILayerDismissReason, event: Event) => void

  /**
   * Other elements that count as inside, like the trigger that opened it.
   * Without the trigger, its press would close the layer and its click
   * would open it again.
   */
  contains?: (target: Node) => boolean
}

/**
 * Puts an overlay into the one layer stack that every Gentl overlay shares
 * (`@ui-sdk/core`'s, so ui-sdk popups join it too): Escape goes to the
 * topmost layer, and an outside press closes the layers above it in order.
 */
export function useLayer(options: ILayerOptions) {
  if (!import.meta.client) {
    return
  }

  watch(options.el, (el, _prevEl, onCleanup) => {
    if (!el) {
      return
    }

    onCleanup(bindLayer(el, {
      onDismiss: options.onDismiss,
      contains: target => !!options.contains?.(target) || isInLaterOverlay(el, target),
    }))
  }, { flush: 'post', immediate: true })
}

/**
 * A press on an overlay opened after this one (its box, wrapper or backdrop)
 * belongs to that overlay: only the topmost layer reacts to it, so a press on
 * a dialog's backdrop closes the dialog but not the menu it was opened from.
 * Overlays are teleported to the body, so a later one follows in the DOM.
 */
function isInLaterOverlay(el: HTMLElement, target: Node) {
  const element = target instanceof Element ? target : target.parentElement
  const overlay = element?.closest('.floating-element, .floating-overlay')

  if (!overlay || overlay === el || overlay.contains(el) || el.contains(overlay)) {
    return false
  }

  return !!(el.compareDocumentPosition(overlay) & Node.DOCUMENT_POSITION_FOLLOWING)
}
