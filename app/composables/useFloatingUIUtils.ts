import type { Middleware } from '@floating-ui/dom'
import type { MaybeElement, ReferenceElement } from '@floating-ui/vue'

export const cover: Middleware = {
  name: 'cover',
  fn: ({ y, rects, placement, middlewareData }) => {
    // `matchHeight` already aligns the floating element with the reference,
    // shifting it again would push it out of the reference bounds
    if (middlewareData.matchHeight) {
      return {}
    }

    const modifier = placement.startsWith('bottom') ? -1 : 1
    const { height: referenceHeight } = rects.reference
    const { height: menuHeight } = rects.floating

    return {
      y: Math.max(y + modifier * (menuHeight / 2) - (referenceHeight / 2), 0),
    }
  },
}

export const fitWidth: Middleware = {
  name: 'fitWidth',
  fn: ({ elements, rects, x }) => {
    const minWidth = rects.reference.width
    const diff = minWidth - rects.floating.width
    elements.floating.style.minWidth = `${minWidth}px`

    if (diff > 0) {
      return { x: x + minWidth / 2 - rects.floating.width / 2 }
    }

    return {}
  },
}

export const matchWidth: Middleware = {
  name: 'matchWidth',
  fn: ({ elements, rects }) => {
    // Floating UI rounds `left` to a device pixel, so the width has to span the rounded edges of the reference.
    // With its fractional width, the right border could be drawn a pixel off the reference's
    const { x, width: referenceWidth } = rects.reference
    const dpr = window.devicePixelRatio || 1
    const width = (Math.round((x + referenceWidth) * dpr) - Math.round(x * dpr)) / dpr
    const floatingElStyle = getComputedStyle(elements.floating)
    const marginLeft = floatingElStyle.marginLeft
    const marginRight = floatingElStyle.marginRight

    elements.floating.style.width = `calc(${width}px - ${marginLeft} - ${marginRight})`
    elements.floating.style.maxWidth = `calc(${width}px - ${marginLeft} - ${marginRight})`

    return {
      x: rects.reference.x,
    }
  },
}

export const matchHeightMiddleware: Middleware = {
  name: 'matchHeight',
  fn: ({ elements, rects }) => {
    const height = rects.reference.height
    const floatingElStyle = getComputedStyle(elements.floating)
    const marginTop = floatingElStyle.marginTop
    const marginBottom = floatingElStyle.marginBottom

    elements.floating.style.height = `calc(${height}px - ${marginTop} - ${marginBottom})`
    elements.floating.style.maxHeight = `calc(${height}px - ${marginTop} - ${marginBottom})`

    return {
      y: rects.reference.y,
    }
  },
}

export function useFloatingUIUtils() {
  function getElement(payload?: {
    elRef?: MaybeRefOrGetter<
      MaybeElement<ReferenceElement> | HTMLElement | string | ((parentEl?: HTMLElement | null) => MaybeElement<ReferenceElement> | HTMLElement | string) | null
    >

    /**
     * When `parentEl` is provided, the element will be searched within it
     */
    parentEl?: HTMLElement
  }) {
    const { elRef, parentEl } = payload ?? {}

    if (!import.meta.client) {
      return null
    }

    const el = unref(elRef)
    if (el === null) {
      return null
    }

    // When the string selector is provided, we need to find the element in the DOM
    if (typeof el === 'string') {
      return (parentEl ?? document).querySelector(el)
    }

    // When the element is already a DOM element, we just use it
    else if (el instanceof HTMLElement) {
      return el
    }

    // When we provided a function to resolve the element, we call it
    else if (typeof el === 'function') {
      return el(parentEl) as HTMLElement
    }

    // Otherwise, we assume it's a reference element
    // @ts-expect-error - We know it's a reference element
    return unrefElement(el)
  }

  function getLastFloatingUIZindex() {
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
