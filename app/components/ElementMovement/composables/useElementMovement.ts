import { Draggable, PointerSensor } from 'dragdoll'
import { disableDocumentSelection } from '../functions/disable-document-selection'

// @vapor-ready — callers pass native DOM refs; active gestures are scoped to their owner.

// Slot consumers can start the same sensor lifecycle from a mouse/pointer handler.
class MovementPointerSensor extends PointerSensor {
  start(event: MouseEvent | PointerEvent) {
    this._onStart(event)
  }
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
}

type IDimensions = {
  x?: number | null
  y?: number | null
  w?: number | null
  h?: number | null
}

export function useElementMovement(payload: {
  constrainToPage?: boolean
  dimensions?: Ref<IDimensions>
  referenceEl?: MaybeRefOrGetter<HTMLElement | null | undefined>
  moveHandle?: MaybeRefOrGetter<HTMLElement | null | undefined>
  resizeHandles?: MaybeRefOrGetter<HTMLElement | null | undefined>
  canMove?: () => boolean
  limits?: {
    minW?: number
    minH?: number
    maxW?: number
    maxH?: number
  }
}) {
  const {
    dimensions = ref({ x: 0, y: 0, w: 0, h: 0 }),
    referenceEl,
    limits,
    constrainToPage = true,
  } = payload

  const isMoving = ref(false)
  const isResizing = ref(false)
  const activeCorner = ref<Corner | null>(null)

  const moveStart = ref<MoveStart>({ x: 0, y: 0, originalX: 0, originalY: 0 })
  const resizeStart = ref<ResizeStart | null>(null)

  function registerHandle(element: HTMLElement, resizing: boolean, sourceEvents: 'pointer' | 'mouse' = 'pointer') {
    let corner: Corner | undefined
    let restoreSelection: (() => void) | undefined
    const sensor = new MovementPointerSensor(element, {
      sourceEvents,
      listenerOptions: { passive: false },
      cancelOnEscape: true,
      startPredicate: event => {
        if (!(event instanceof MouseEvent) || event.button !== 0 || isMoving.value || isResizing.value) {
          return false
        }
        if (resizing) {
          corner = event.target instanceof Element
            ? event.target.closest<HTMLElement>('[data-resize-corner]')?.dataset.resizeCorner as Corner | undefined
            : undefined
          if (!corner) {
            return false
          }
        } else if (payload.canMove && !payload.canMove()) {
          return false
        }
        event.preventDefault()

        return true
      },
    })
    const draggable = new Draggable([sensor], {
      // Vue owns the geometry; Dragdoll provides pointer lifecycle and RAF sampling.
      elements: () => [],
      startPredicate: () => true,
      onStart: drag => {
        restoreSelection = disableDocumentSelection()
        const pos = drag.startEvent
        if (resizing && corner) {
          // The model describes the box; the reference rect (the handle layer,
          // inside any border) only fills values the model does not set yet,
          // such as a Menu's size before its first measurement (0 or unset).
          const rect = toValue(referenceEl)?.getBoundingClientRect()
          resizeStart.value = {
            corner,
            startMouse: { x: pos.x, y: pos.y },
            original: {
              x: dimensions.value.x ?? rect?.x ?? 0,
              y: dimensions.value.y ?? rect?.y ?? 0,
              w: dimensions.value.w || rect?.width || 0,
              h: dimensions.value.h || rect?.height || 0,
            },
          }
          isResizing.value = true
          activeCorner.value = corner
        } else {
          moveStart.value = {
            x: pos.x,
            y: pos.y,
            originalX: dimensions.value.x ?? 0,
            originalY: dimensions.value.y ?? 0,
          }
          isMoving.value = true
        }
      },
      onMove: drag => resizing ? updateResize(drag.moveEvent) : updateMove(drag.moveEvent),
      onEnd: drag => {
        // The release can arrive before Dragdoll's next sampled frame.
        if (drag.endEvent?.type === 'end') {
          if (resizing) {
            updateResize(drag.endEvent)
          } else {
            updateMove(drag.endEvent)
          }
        }
        restoreSelection?.()
        restoreSelection = undefined
        isMoving.value = false
        isResizing.value = false
        activeCorner.value = null
      },
    })

    return {
      sensor,
      dispose() {
        sensor.cancel()
        draggable.destroy()
        sensor.destroy()
      },
    }
  }

  let slotMove: ReturnType<typeof registerHandle> | undefined
  function disposeSlotMove() {
    slotMove?.dispose()
    slotMove = undefined
  }

  function startMove(event: MouseEvent | PointerEvent) {
    if (!(event.currentTarget instanceof HTMLElement) || event.button !== 0
      || isMoving.value || isResizing.value || (payload.canMove && !payload.canMove())) {
      return
    }

    disposeSlotMove()
    slotMove = registerHandle(event.currentTarget, false, event instanceof PointerEvent ? 'pointer' : 'mouse')
    slotMove.sensor.start(event)
  }

  // Handles and their owner can mount later (for example when a Menu opens).
  watch(
    () => [toValue(payload.moveHandle), toValue(payload.resizeHandles), toValue(referenceEl)] as const,
    ([moveHandle, resizeHandles], _, onCleanup) => {
      const registrations = [
        moveHandle ? registerHandle(moveHandle, false) : undefined,
        resizeHandles ? registerHandle(resizeHandles, true) : undefined,
      ]
      onCleanup(() => {
        registrations.forEach(registration => registration?.dispose())
        disposeSlotMove()
      })
    },
    { immediate: true, flush: 'post' },
  )
  onScopeDispose(disposeSlotMove)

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

    const { original, startMouse, corner } = resizeStart.value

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
    const minW = limits?.minW ?? 0
    const minH = limits?.minH ?? 0
    const maxW = limits?.maxW ?? Number.POSITIVE_INFINITY
    const maxH = limits?.maxH ?? Number.POSITIVE_INFINITY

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
    if (constrainToPage) {
      const page = getPageBox()
      const right = original.x + original.w
      const bottom = original.y + original.h

      if (corner === 'e' || corner === 'ne' || corner === 'se') {
        newWidth = Math.min(newWidth, Math.max(0, page.width - original.x))
      }
      if (isWest) {
        newWidth = Math.min(newWidth, Math.max(0, right))
        newX = right - newWidth
      }
      if (corner === 's' || corner === 'sw' || corner === 'se') {
        newHeight = Math.min(newHeight, Math.max(0, page.height - original.y))
      }
      if (isNorth) {
        newHeight = Math.min(newHeight, Math.max(0, bottom))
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
