/**
 * Tells whether a floating UI (menu, dialog…) was open above an element when
 * the pointer went down, so an outside click closes only the topmost layer.
 *
 * Sampled at the press: the floating UI closes on the same `click` and may
 * leave the DOM before the element's own click-outside handler runs
 */
export function useFloatingAbovePress(
  elRef: MaybeRefOrGetter<HTMLElement | null | undefined>,
) {
  let isFloatingAbove = false

  useEventListener(
    window,
    'pointerdown',
    () => {
      const el = toValue(elRef)

      // A floating UI holding the element (a drawer in a dialog) is below it
      isFloatingAbove = !!el && Array.from(document.querySelectorAll('.floating-element'))
        .some(floatingEl => !el.contains(floatingEl) && !floatingEl.contains(el))
    },
    { passive: true, capture: true },
  )

  /**
   * Whether the last press happened while a floating UI was open above the element
   */
  function wasFloatingAbove() {
    return isFloatingAbove
  }

  return { wasFloatingAbove }
}
