// @vapor-ready: watch + DOM element getters only, no implicit component instance

type IUseDrawerLayerOptions = {
  el: () => HTMLElement | null | undefined
  isOpen: () => boolean

  /**
   * A press outside every layer closes the drawer
   */
  closeOnPressOutside: () => boolean | undefined

  /**
   * Escape closes the drawer (it covers the page, like a sheet)
   */
  closeOnEscape: () => boolean | undefined

  /**
   * Selectors of elements whose presses don't count as outside
   */
  ignore?: () => string[] | undefined

  onClose: () => void
}

/**
 * Makes an open drawer a layer of the shared stack (`useLayer`): Escape and
 * outside presses reach it only when no menu or dialog is open above it
 */
export function useDrawerLayer(options: IUseDrawerLayerOptions) {
  useLayer({
    el: () => {
      const isLayer = options.isOpen() && (options.closeOnPressOutside() || options.closeOnEscape())

      return isLayer ? options.el() : undefined
    },
    contains: target => {
      const element = target instanceof Element ? target : target.parentElement

      return !!options.ignore?.()?.some(selector => element?.closest(selector))
    },
    onDismiss: reason => {
      const shouldClose = reason === 'escape-key'
        ? options.closeOnEscape()
        : reason === 'outside-press' && options.closeOnPressOutside() && !isOverlayOpenAbove(options.el())

      if (shouldClose) {
        options.onClose()
      }
    },
  })
}

/**
 * The stack closes every layer the press is outside of, the drawer too when a
 * menu opened above it; like before, that press only closes the menu
 */
function isOverlayOpenAbove(el: HTMLElement | null | undefined) {
  return !!el && [...document.querySelectorAll('.floating-element')]
    .some(overlay => !el.contains(overlay) && !overlay.contains(el))
}
