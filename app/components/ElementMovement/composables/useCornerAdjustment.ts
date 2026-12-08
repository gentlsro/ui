import { bindDrag } from '@ui-sdk/core'
import { disableDocumentSelection } from '../functions/disable-document-selection'

// @vapor-ready — native handles and scope-owned ui-sdk drag registration.

// Types
import type { ICornerResizeProps } from '../types/corner-resize-props.type'

type Corner = 'nw' | 'n' | 'ne' | 'w' | 'e' | 'sw' | 's' | 'se'

type CornerLimits = { min?: number, max?: number }

type CornerStart = {
  corner: Corner
  startMouse: { x: number, y: number }
  originalValue: number
}

export function useCornerAdjustment(payload: {
  corners: Ref<ICornerResizeProps['modelValue']>
  handles: Readonly<Ref<HTMLElement | null | undefined>>
  // Read on every move so prop changes apply without remounting
  limits?: MaybeRefOrGetter<Partial<Record<Corner, CornerLimits>> | undefined>
  step?: MaybeRefOrGetter<number | null | undefined>
  inverted?: MaybeRefOrGetter<boolean | Partial<Record<Corner, boolean>> | undefined>
}) {
  const { corners, handles } = payload

  // Initialize corners if not set
  if (!corners.value) {
    corners.value = { nw: 0, n: 0, ne: 0, w: 0, e: 0, sw: 0, s: 0, se: 0 }
  }

  const isAdjusting = ref(false)
  const activeCorner = ref<Corner | null>(null)
  const cornerStart = ref<CornerStart | null>(null)

  // Helper to check if a corner should be inverted
  function isCornerInverted(corner: Corner): boolean {
    const inverted = toValue(payload.inverted)
    if (typeof inverted === 'boolean') {
      return inverted
    }
    if (inverted && typeof inverted === 'object') {
      return inverted[corner] === true
    }

    return false
  }

  watch(handles, (element, _, onCleanup) => {
    if (!element) {
      return
    }
    let restoreSelection: (() => void) | undefined
    let stopDrag: (() => void) | undefined

    // Escape ends the gesture where it is and still reaches anything around it
    function onEscape(event: KeyboardEvent) {
      if (event.key === 'Escape' && stopDrag) {
        stopDrag()
        endDrag()
      }
    }

    function endDrag() {
      document.removeEventListener('keydown', onEscape, true)
      stopDrag = undefined
      isAdjusting.value = false
      activeCorner.value = null
      cornerStart.value = null
      restoreSelection?.()
      restoreSelection = undefined
    }

    function onPointerDown(down: PointerEvent) {
      if (down.button !== 0 || stopDrag) {
        return
      }

      const corner = down.target instanceof Element
        ? down.target.closest<HTMLElement>('[data-adjust-corner]')?.dataset.adjustCorner as Corner | undefined
        : undefined

      if (!corner || !(corner in (corners.value ?? {}))) {
        return
      }

      down.preventDefault()
      // The gesture starts with the press (no threshold)
      restoreSelection = disableDocumentSelection()
      cornerStart.value = {
        corner,
        startMouse: { x: down.clientX, y: down.clientY },
        originalValue: corners.value?.[corner] ?? 0,
      }
      isAdjusting.value = true
      activeCorner.value = corner
      document.addEventListener('keydown', onEscape, true)
      stopDrag = bindDrag(element!, down, {
        onMove: updateCorner,
        onEnd: endDrag,
      })
    }

    element.addEventListener('pointerdown', onPointerDown)
    onCleanup(() => {
      element.removeEventListener('pointerdown', onPointerDown)

      // A gesture running when the handles go away ends where it is
      if (stopDrag) {
        stopDrag()
        endDrag()
      }
    })
  }, { immediate: true, flush: 'post' })

  function updateCorner(pos: { x: number, y: number }) {
    if (!isAdjusting.value || !cornerStart.value) {
      return
    }

    const { corner, startMouse, originalValue = 0 } = cornerStart.value

    const dx = pos.x - startMouse.x
    const dy = pos.y - startMouse.y

    let delta = 0

    // Determine the direction of adjustment based on corner
    switch (corner) {
      case 'e':
      case 'ne':
      case 'se':
        // East-facing corners: right increases value
        delta = dx
        break
      case 'w':
      case 'nw':
      case 'sw':
        // West-facing corners: left increases value
        delta = -dx
        break
      case 's':
        // South corner: down increases value
        delta = dy
        break
      case 'n':
        // North corner: up increases value
        delta = -dy
        break
    }

    // Apply inversion if needed
    if (isCornerInverted(corner)) {
      delta = -delta
    }

    // Calculate raw new value
    let newValue = originalValue + delta

    // Apply stepping if defined
    const step = toValue(payload.step)
    if (step && step > 0) {
      newValue = Math.round(newValue / step) * step
    }

    // Apply limits if defined
    const cornerLimits = toValue(payload.limits)?.[corner]
    if (cornerLimits) {
      if (cornerLimits.min !== undefined) {
        newValue = Math.max(cornerLimits.min!, newValue)
      }
      if (cornerLimits.max !== undefined) {
        newValue = Math.min(cornerLimits.max!, newValue)
      }
    }

    (corners.value as Record<Corner, number>) = {
      ...(corners.value as Record<Corner, number>),
      [corner]: newValue,
    }
  }

  return { isAdjusting, activeCorner }
}
