import { position } from '@ui-sdk/core'
import type { Align, Anchor, PositionOptions } from '@ui-sdk/core'

type PopupSide = 'top' | 'bottom' | 'left' | 'right'

/** Where a popup opens: a side, optionally aligned to its start or end (`bottom` alone is centred) */
export type PopupPlacement = PopupSide | `${PopupSide}-start` | `${PopupSide}-end`

/** A gap from the anchor, or `{ mainAxis, crossAxis }` for the gap and a shift along it */
export type PopupOffset = number | {
  mainAxis?: number
  crossAxis?: number
  alignmentAxis?: number | null
}

export function resolveOffset(offset?: PopupOffset) {
  if (typeof offset === 'number') {
    return { sideOffset: offset, alignOffset: 0 }
  }

  return {
    sideOffset: offset?.mainAxis ?? 0,
    alignOffset: offset?.alignmentAxis ?? offset?.crossAxis ?? 0,
  }
}

export function parsePlacement(placement?: PopupPlacement, fallback: PopupPlacement = 'bottom') {
  const [side, align] = (placement ?? fallback).split('-') as [PopupSide, 'start' | 'end' | undefined]

  return { side, align: (align ?? 'center') as Align }
}

/**
 * Keeps `el` placed against `anchor` with the ui-sdk `position`, while both are there. The side it
 * lands on (it flips when there isn't room) comes back as `placement`.
 */
export function usePopupPosition(payload: {
  anchor: () => Anchor | null | undefined
  el: () => HTMLElement | null | undefined

  /** Read on every check, so it can depend on the popup's or the anchor's size */
  options: () => PositionOptions

  /** Places it once and leaves it there */
  once?: () => boolean
}) {
  const { anchor, el, options, once } = payload
  const placement = ref<PopupPlacement>()
  let stop: ReturnType<typeof position> | undefined

  // (positioning needs the DOM: nothing to do on the server)
  if (!import.meta.client) {
    return { placement, place: () => {} }
  }

  watch([anchor, el], ([anchorEl, floatingEl], _, onCleanup) => {
    if (!anchorEl || !floatingEl) {
      return
    }

    const cleanup = position(anchorEl, floatingEl, options)

    const readPlacement = () => {
      const side = floatingEl.getAttribute('data-side') as PopupSide | null
      const align = floatingEl.getAttribute('data-align')

      if (side) {
        placement.value = align && align !== 'center'
          ? `${side}-${align as 'start' | 'end'}`
          : side
      }
    }

    const observer = new MutationObserver(readPlacement)
    observer.observe(floatingEl, { attributes: true, attributeFilter: ['data-side', 'data-align'] })
    readPlacement()

    if (once?.()) {
      cleanup()
    } else {
      stop = cleanup
    }

    onCleanup(() => {
      observer.disconnect()
      cleanup()
      stop = undefined
    })
  }, { immediate: true, flush: 'post' })

  // Reactive options (a new side, offset...) apply while it's open
  watchEffect(() => {
    options()
    stop?.follow()
  })

  return {
    placement,

    /** Places it again now, e.g. after its content changed */
    place: () => stop?.place(),
  }
}
