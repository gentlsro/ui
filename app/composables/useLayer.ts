// @vapor-ready: watch + DOM element getters only, no implicit component instance

import { bindLayer } from '@ui-sdk/core'
import { isContentSizedFrame } from '../utils/content-sized-frame'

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
   * Escape or a press outside, when this is the topmost layer, asks it to
   * close. Only asks: a persistent overlay may stay open, and the press is
   * still taken, so the layers under it stay open too.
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

  /**
   * The layer stands in for an overlay that still loads: its `el` is an element that stays on the page, so it leaves
   * the stack at once instead of with that element
   */
  isPending?: boolean
}

export type IHideableLayer = {
  el: HTMLElement

  /** The element bound as the layer (`el` may be a wrapper around it) */
  layerEl: HTMLElement

  type: IHideableOptions['type']
  hide: IHideableOptions['hide']
  isClosed?: boolean
}

/** The elements of every layer bound through `useLayer`, oldest first */
let layerEls: HTMLElement[] = []

/**
 * Whether a layer opened after the one `el` sits in is still on the page (a
 * menu or dialog opened from it, not an unrelated tooltip or toast). Without
 * a layer around `el`, any layer counts as above it.
 */
export function hasLayerAbove(el: Element) {
  const index = layerEls.findLastIndex(layerEl => layerEl.contains(el))

  return index < layerEls.length - 1
}

/**
 * The overlay `$hide()` knows, opened last up to the layer `el` sits in: the
 * one to hide every overlay after (`ignoreUntilEl`), so only those opened
 * above `el` close. A drawer in a dialog is no `.floating-element`, yet the
 * dialog stays open.
 */
export function getHideableLayerBelow(el: Element) {
  const index = layerEls.findLastIndex(layerEl => layerEl.contains(el))

  if (index === -1) {
    return undefined
  }

  const layersBelow = layerEls.slice(0, index + 1)

  return getHideableLayers().findLast(layer => layersBelow.includes(layer.layerEl))?.el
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
 * Outside presses a layer has already taken. The stack dismisses every layer a
 * press is outside of, from the top, with the same event; the topmost one takes
 * it and the layers under it stay open, as in 2.3: a press outside a Selector's
 * menu in a dialog closes the menu, the next press the dialog.
 */
const handledOutsidePresses = new WeakSet<Event>()

/**
 * Takes an outside press for a popup outside `useLayer` (a ui-sdk popup such as
 * the Selector's menu), so the layers under it leave the press alone
 */
export function takeOutsidePress(event: Event) {
  handledOutsidePresses.add(event)
}

/**
 * Puts an overlay into the one layer stack that every Gentl overlay shares
 * (`@ui-sdk/core`'s, so ui-sdk popups join it too): Escape goes to the
 * topmost layer, and so does an outside press.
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
      onDismiss: (reason, event) => {
        if (reason === 'outside-press') {
          if (handledOutsidePresses.has(event)) {
            return
          }

          handledOutsidePresses.add(event)
        }

        options.onDismiss(reason, event)
      },
      contains: target => !!options.contains?.(target) || isInLaterOverlay(el, target),
      closeOnBlur: isContentSizedFrame.value && options.hideable?.type === 'menu',
    }))

    layerEls = [...layerEls, el]
    onCleanup(() => {
      layerEls = layerEls.filter(layerEl => layerEl !== el)
    })

    if (options.hideable) {
      onCleanup(addHideableLayer(el, options.hideable))
    }
  }, { flush: 'post', immediate: true })
}

function addHideableLayer(el: HTMLElement, options: IHideableOptions) {
  const layer: IHideableLayer = {
    el: options.el?.() ?? el,
    layerEl: el,
    type: options.type,
    hide: options.hide,
  }

  pruneHideableLayers()
  hideableLayers.push(layer)

  // A closed overlay keeps its place while its leave transition runs, so a
  // `$hide()` during the leave doesn't close the overlay under it
  return () => {
    layer.isClosed = true

    if (options.isPending) {
      hideableLayers = hideableLayers.filter(item => item !== layer)
    }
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
