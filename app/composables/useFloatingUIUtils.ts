/** DOM target contract shared by overlay props and their resolver. */
export type FloatingTarget
  = | Element
    | string
    | { element: MaybeRefOrGetter<Element | null | undefined> }
    | { $el: unknown }
    | Ref<FloatingTarget>
    | ((parentEl?: HTMLElement) => FloatingTarget)
    | null
    | undefined

export function useFloatingUIUtils() {
  function getElement(payload?: {
    elRef?: FloatingTarget

    /**
     * When `parentEl` is provided, the element will be searched within it
     */
    parentEl?: HTMLElement
  }): Element | null {
    const { elRef, parentEl } = payload ?? {}

    if (!import.meta.client) {
      return null
    }

    const el = unref(elRef)

    // Resolve getter results through the same contract as direct props.
    if (typeof el === 'function') {
      return getElement({ elRef: el(parentEl), parentEl })
    }

    if (typeof el === 'string') {
      return (parentEl ?? document).querySelector(el)
    }

    if (el instanceof Element) {
      return el
    }

    if (el && typeof el === 'object') {
      // Explicit expose takes priority, including a temporarily missing element.
      if ('element' in el) {
        const element = toValue(el.element)

        return element instanceof Element ? element : null
      }

      // Compatibility for existing VDOM callers; never inspect private instances.
      /* eslint-disable vapor/renderer-independent -- fallback for VDOM refs without an exposed element; `element` is checked first */
      if ('$el' in el && el.$el instanceof Element) {
        return el.$el
      }
      /* eslint-enable vapor/renderer-independent */
    }

    return null
  }

  function getLastFloatingUIZindex() {
    // While hydrating, the overlays already in <body> came from the server, which stacked them all from this base:
    // reading theirs would give the later ones a z-index the server HTML does not have (their DOM order stacks them)
    if (!import.meta.client || tryUseNuxtApp()?.isHydrating) {
      return 2999
    }

    const lastFloatingElement = Array.from(document.body.children)
      .toReversed()
      .find(child => {
        if (!child.classList.contains('floating-element')) {
          return false
        }

        const z = Number.parseFloat(
          getComputedStyle(child).getPropertyValue('--zIndex'),
        )

        return Number.isFinite(z) && z > 0
      }) as HTMLElement | undefined

    if (!lastFloatingElement) {
      return 2999
    }

    return Number.parseFloat(
      getComputedStyle(lastFloatingElement).getPropertyValue('--zIndex'),
    )
  }

  function getLastFloatingUI() {
    if (!import.meta.client) {
      return
    }

    return Array.from(document.body.children)
      .toReversed()
      .find(child => child.classList.contains('floating-element')) as HTMLElement
  }

  return {
    getElement,
    getLastFloatingUIZindex,
    getLastFloatingUI,
  }
}
