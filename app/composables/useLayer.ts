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

  /**
   * Lets `$hide()` find and close this overlay. Drawers leave it out, so
   * `$hide()` never closes them.
   */
  hideable?: IHideableOptions
}

export type IHideableOptions = {
  /** What `$hide({ type })` matches */
  type: 'menu' | 'dialog'

  /** Closes the overlay; `force` closes a persistent one too */
  hide: (force?: boolean) => void

  /**
   * The element `$hide()` callers know the overlay by, when it isn't `el`:
   * a dialog's wrapper rather than its box
   */
  el?: () => HTMLElement | null | undefined
}

export type IHideableLayer = {
  el: HTMLElement
  type: IHideableOptions['type']
  hide: IHideableOptions['hide']
  isClosed?: boolean
}

/** The overlays on the page that `$hide()` can close, oldest first */
let hideableLayers: IHideableLayer[] = []

export function getHideableLayers(): readonly IHideableLayer[] {
  pruneHideableLayers()

  return hideableLayers
}

/** Forgets the closed overlays whose element has left the page */
function pruneHideableLayers() {
  hideableLayers = hideableLayers.filter(layer => !layer.isClosed || layer.el.isConnected)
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

    if (options.hideable) {
      onCleanup(addHideableLayer(el, options.hideable))
    }
  }, { flush: 'post', immediate: true })
}

function addHideableLayer(el: HTMLElement, options: IHideableOptions) {
  const layer: IHideableLayer = {
    el: options.el?.() ?? el,
    type: options.type,
    hide: options.hide,
  }

  pruneHideableLayers()
  hideableLayers.push(layer)

  // A closed overlay keeps its place while its leave transition runs, so a
  // `$hide()` during the leave doesn't close the overlay under it
  return () => {
    layer.isClosed = true
  }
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
