import { bindDrag } from '@ui-sdk/core'
import { disableDocumentSelection } from '../functions/disable-document-selection'

// @vapor-ready — callers pass native DOM refs; active gestures are scoped to their owner.

// The press behind a `mousedown` (every `mousedown` follows its `pointerdown`), for `startMove`.
let lastPointerDown: PointerEvent | undefined

if (import.meta.client) {
  document.addEventListener('pointerdown', event => lastPointerDown = event, { capture: true, passive: true })
}

type Corner = 'nw' | 'n' | 'ne' | 'w' | 'e' | 'sw' | 's' | 'se'

type MoveStart = {
  x: number
  y: number
  originalX: number
  originalY: number
}

type ResizeStart = {
  corner: Corner
  startMouse: { x: number, y: number }
  original: { x: number, y: number, w: number, h: number }
  pageOrigin: { left: number, top: number, right: number, bottom: number }
}

type IDimensions = {
  x?: number | null
  y?: number | null
  w?: number | null
  h?: number | null
}

type IElementLimits = {
  minW?: number
  minH?: number
  maxW?: number
  maxH?: number
}

export function useElementMovement(payload: {
  constrainToPage?: MaybeRefOrGetter<boolean | undefined>
  dimensions?: Ref<IDimensions>
  referenceEl?: MaybeRefOrGetter<HTMLElement | null | undefined>
  moveHandle?: MaybeRefOrGetter<HTMLElement | null | undefined>
  resizeHandles?: MaybeRefOrGetter<HTMLElement | null | undefined>
  canMove?: () => boolean
  limits?: MaybeRefOrGetter<IElementLimits | undefined>
}) {
  const {
    dimensions = ref({ x: 0, y: 0, w: 0, h: 0 }),
    referenceEl,
  } = payload

  const isMoving = ref(false)
  const isResizing = ref(false)
  const activeCorner = ref<Corner | null>(null)

  const moveStart = ref<MoveStart>({ x: 0, y: 0, originalX: 0, originalY: 0 })
  const resizeStart = ref<ResizeStart | null>(null)

  let stopDrag: (() => void) | undefined
  let endDrag: (() => void) | undefined

  /** Ends a running gesture where it is (the owner or its handle went away). */
  function cancelDrag() {
    stopDrag?.()
    endDrag?.()
  }

  /** Starts moving (or, on a `[data-resize-corner]` handle, resizing) from a primary press on `element`. */
  function startDrag(element: HTMLElement, down: PointerEvent, resizing: boolean) {
    if (down.button !== 0 || isMoving.value || isResizing.value || stopDrag) {
      return
    }

    let corner: Corner | undefined

    if (resizing) {
      corner = down.target instanceof Element
        ? down.target.closest<HTMLElement>('[data-resize-corner]')?.dataset.resizeCorner as Corner | undefined
        : undefined

      if (!corner) {
        return
      }
    } else if (payload.canMove && !payload.canMove()) {
      return
    }

    down.preventDefault()
    let restoreSelection: (() => void) | undefined

    // Escape ends the gesture where it is and still reaches the Menu around it (which closes)
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        cancelDrag()
      }
    }

    endDrag = () => {
      stopDrag = undefined
      endDrag = undefined
      document.removeEventListener('keydown', onEscape, true)
      restoreSelection?.()
      restoreSelection = undefined
      isMoving.value = false
      isResizing.value = false
      activeCorner.value = null
    }

    // The gesture starts with the press (no threshold): the handle is the only thing it can mean.
    restoreSelection = disableDocumentSelection()
    const pos = { x: down.clientX, y: down.clientY }

    if (resizing && corner) {
      // The model describes the box; the reference rect (the handle layer,
      // inside any border) only fills values the model does not set yet,
      // such as a Menu's size before its first measurement (0 or unset).
      const rect = toValue(referenceEl)?.getBoundingClientRect()
      const original = {
        x: dimensions.value.x ?? rect?.x ?? 0,
        y: dimensions.value.y ?? rect?.y ?? 0,
        w: dimensions.value.w || rect?.width || 0,
        h: dimensions.value.h || rect?.height || 0,
      }
      const hasMeasuredRect = !!rect && (rect.width > 0 || rect.height > 0)
      const pageOrigin = hasMeasuredRect
        ? { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }
        : {
            left: original.x,
            top: original.y,
            right: original.x + original.w,
            bottom: original.y + original.h,
          }

      resizeStart.value = {
        corner,
        startMouse: pos,
        original,
        pageOrigin,
      }
      isResizing.value = true
      activeCorner.value = corner
    } else {
      moveStart.value = {
        ...pos,
        originalX: dimensions.value.x ?? 0,
        originalY: dimensions.value.y ?? 0,
      }
      isMoving.value = true
    }

    // Vue owns the geometry; ui-sdk provides the pointer lifecycle (capture, Escape, the release's click).
    document.addEventListener('keydown', onEscape, true)
    stopDrag = bindDrag(element, down, {
      onMove: pos => resizing ? updateResize(pos) : updateMove(pos),
      onEnd: () => endDrag?.(),
    })
  }

  function registerHandle(element: HTMLElement, resizing: boolean) {
    const onPointerDown = (event: PointerEvent) => startDrag(element, event, resizing)
    element.addEventListener('pointerdown', onPointerDown)

    return () => element.removeEventListener('pointerdown', onPointerDown)
  }

  /**
   * A slot's own move handle, bound to `pointerdown` or `mousedown` (or both: the `mousedown` that follows a
   * `pointerdown` finds the drag running). A `mousedown` drags with the press that caused it.
   */
  function startMove(event: MouseEvent | PointerEvent) {
    const down = event instanceof PointerEvent ? event : lastPointerDown

    if (down && event.currentTarget instanceof HTMLElement && down.target === event.target) {
      startDrag(event.currentTarget, down, false)
    }
  }

  // Handles and their owner can mount later (for example when a Menu opens).
  watch(
    () => [toValue(payload.moveHandle), toValue(payload.resizeHandles), toValue(referenceEl)] as const,
    ([moveHandle, resizeHandles], _, onCleanup) => {
      const releases = [
        moveHandle ? registerHandle(moveHandle, false) : undefined,
        resizeHandles ? registerHandle(resizeHandles, true) : undefined,
      ]
      onCleanup(() => {
        releases.forEach(release => release?.())
        cancelDrag()
      })
    },
    { immediate: true, flush: 'post' },
  )
  onScopeDispose(cancelDrag)

  // Visible viewport without scrollbars; the moved/resized boxes are fixed
  // and measured with getBoundingClientRect
  function getPageBox() {
    if (typeof window === 'undefined') {
      return { width: Number.POSITIVE_INFINITY, height: Number.POSITIVE_INFINITY }
    }

    return {
      width: document.documentElement.clientWidth || window.innerWidth,
      height: document.documentElement.clientHeight || window.innerHeight,
    }
  }

  function updateMove(pos: { x: number, y: number }) {
    if (!isMoving.value) {
      return
    }

    const dx = pos.x - moveStart.value.x
    const dy = pos.y - moveStart.value.y

    const proposedX = moveStart.value.originalX + dx
    const proposedY = moveStart.value.originalY + dy

    const width = dimensions.value.w ?? 0
    const height = dimensions.value.h ?? 0

    const page = getPageBox()
    const maxX = Math.max(0, page.width - width)
    const maxY = Math.max(0, page.height - height)

    dimensions.value.x = Math.min(Math.max(0, proposedX), maxX)
    dimensions.value.y = Math.min(Math.max(0, proposedY), maxY)
  }

  function updateResize(pos: { x: number, y: number }) {
    if (!isResizing.value || !resizeStart.value) {
      return
    }

    const { original, pageOrigin, startMouse, corner } = resizeStart.value

    const dx = pos.x - startMouse.x
    const dy = pos.y - startMouse.y

    let newX = original.x
    let newY = original.y
    let newWidth = original.w
    let newHeight = original.h

    switch (corner) {
      case 'nw':
        newWidth = original.w - dx
        newHeight = original.h - dy
        newX = original.x + dx
        newY = original.y + dy
        break
      case 'n':
        newHeight = original.h - dy
        newY = original.y + dy
        break
      case 'ne':
        newWidth = original.w + dx
        newHeight = original.h - dy
        newX = original.x
        newY = original.y + dy
        break
      case 'w':
        newWidth = original.w - dx
        newX = original.x + dx
        break
      case 'e':
        newWidth = original.w + dx
        break
      case 'sw':
        newWidth = original.w - dx
        newX = original.x + dx
        newHeight = original.h + dy
        break
      case 's':
        newHeight = original.h + dy
        break
      case 'se':
        newWidth = original.w + dx
        newHeight = original.h + dy
        break
    }

    // Clamp by limits
    const currentLimits = toValue(payload.limits)
    const minW = currentLimits?.minW ?? 0
    const minH = currentLimits?.minH ?? 0
    const maxW = currentLimits?.maxW ?? Number.POSITIVE_INFINITY
    const maxH = currentLimits?.maxH ?? Number.POSITIVE_INFINITY

    const isWest = corner === 'w' || corner === 'nw' || corner === 'sw'
    const isNorth = corner === 'n' || corner === 'nw' || corner === 'ne'

    if (newWidth < minW) {
      if (isWest) {
        newX += newWidth - minW
      }
      newWidth = minW
    }
    if (newWidth > maxW) {
      if (isWest) {
        newX += newWidth - maxW
      }
      newWidth = maxW
    }

    if (newHeight < minH) {
      if (isNorth) {
        newY += newHeight - minH
      }
      newHeight = minH
    }
    if (newHeight > maxH) {
      if (isNorth) {
        newY += newHeight - maxH
      }
      newHeight = maxH
    }

    // Then keep the box inside the page (viewport) on both axes; the opposite
    // edge stays anchored and a box that starts off screen gets a size of 0
    const shouldConstrainToPage = toValue(payload.constrainToPage) ?? true
    if (shouldConstrainToPage) {
      const page = getPageBox()
      const right = original.x + original.w
      const bottom = original.y + original.h

      if (corner === 'e' || corner === 'ne' || corner === 'se') {
        newWidth = Math.min(newWidth, Math.max(0, page.width - pageOrigin.left))
      }
      if (isWest) {
        newWidth = Math.min(newWidth, Math.max(0, pageOrigin.right))
        newX = right - newWidth
      }
      if (corner === 's' || corner === 'sw' || corner === 'se') {
        newHeight = Math.min(newHeight, Math.max(0, page.height - pageOrigin.top))
      }
      if (isNorth) {
        newHeight = Math.min(newHeight, Math.max(0, pageOrigin.bottom))
        newY = bottom - newHeight
      }
    }

    dimensions.value.w = newWidth
    dimensions.value.h = newHeight
    dimensions.value.x = newX
    dimensions.value.y = newY
  }

  return { isMoving, isResizing, activeCorner, startMove }
}
