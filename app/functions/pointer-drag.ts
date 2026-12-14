import { bindDrag, bindDragPreview, createAutoScroll, dragThreshold } from '@ui-sdk/core'
import type { DragPreview } from '@ui-sdk/core'

/** A pointer position in viewport pixels. */
export type IDragPoint = { x: number, y: number }

export type IPointerDragOptions = {
  /** Whether a press may start a drag (a press on a button inside an entry may not). Default: any primary press. */
  accepts?: (event: PointerEvent) => boolean

  /**
   * The element the floating copy is made of, or `false` for no copy (a drag that paints over what it passes).
   * Default: the element the drag is attached to.
   */
  preview?: (() => HTMLElement) | false

  /** The drag starts (the pointer moved past the threshold); return `false` to let the press go. */
  onStart?: (point: IDragPoint) => boolean | void

  /** The pointer moved, or a scroller under it scrolled (the content moved under a still pointer). */
  onMove: (point: IDragPoint) => void

  /**
   * The list's scroller: while the pointer is past its top or bottom (within its width), it keeps scrolling as if the
   * pointer were on its edge. Without it only the scrollers under the pointer scroll.
   */
  scroller?: () => HTMLElement | null | undefined

  /**
   * `'y'`: auto-scroll only up and down, for a drag along a column that sits at the scroller's left or right edge (a
   * pinned column would otherwise scroll the rows sideways). Needs `scroller`. Default: both axes.
   */
  autoScrollAxis?: 'y'

  /** Adjusts the floating copy once made (strip the row's state, add a class). */
  decorate?: (copy: HTMLElement) => void

  /** The drag ended at `point`: dropped, or `canceled` (Escape, the browser took the pointer, the release). */
  onEnd: (canceled: boolean, point: IDragPoint) => void

  /**
   * Touch only: how long (ms) a finger must rest, within `HOLD_TOLERANCE` px, before it may drag. A finger that moves
   * sooner scrolls the page as usual; once the time is up, the scroll stays off until the drag ends. For draggables
   * without `touch-action: none`. Default: none (a touch drags as soon as it moves, like the mouse).
   */
  touchHold?: number
}

/** How far (px) a finger may wander during a `touchHold` and still drag. */
const HOLD_TOLERANCE = 10

// A touch drag after a hold keeps the browser from scrolling with the finger.
function preventScroll(event: TouchEvent) {
  if (event.cancelable) {
    event.preventDefault()
  }
}

// Text selection stays off while any drag runs (several pointers can drag at once).
let selectionLocks = 0

function lockSelection(doc: Document) {
  const root = doc.documentElement

  if (selectionLocks++ === 0) {
    root.classList.add('select-none')
  }

  let held = true

  return () => {
    if (held) {
      held = false

      if (--selectionLocks === 0) {
        root.classList.remove('select-none')
      }
    }
  }
}

/**
 * A point past a scroller's top/bottom (within its width) or left/right (within its height) moved onto its edge,
 * where auto-scroll scrolls it fastest.
 */
function toEdge(point: IDragPoint, scroller: HTMLElement | null | undefined): IDragPoint {
  if (!scroller) {
    return point
  }

  const box = scroller.getBoundingClientRect()
  const inX = point.x >= box.left && point.x <= box.right
  const inY = point.y >= box.top && point.y <= box.bottom

  if (inX && !inY) {
    return { x: point.x, y: point.y < box.top ? box.top + 1 : box.bottom - 1 }
  }

  if (inY && !inX) {
    return { x: point.x < box.left ? box.left + 1 : box.right - 1, y: point.y }
  }

  return point
}

/**
 * Drags `el` with the pointer on ui-sdk's drag building blocks (the engine of List, Tree, QueryBuilder and the Pivot
 * configuration; their hit-testing stays their own). A press moves nothing until the pointer travels `dragThreshold`
 * (3 px), so a click stays a click; then a copy of the element (`data-drag-preview`) follows the pointer in the top
 * layer, above popups and modal dialogs, the scroller under the pointer scrolls near its edges, any scroll finds the
 * target again, Escape cancels without reaching a popup around it, and the release swallows the click it would send.
 *
 * Returns `cancel` (ends a running drag as canceled; `el` stays draggable) and `release` (detaches from `el`: it ends a
 * running drag as canceled, unless `keepRunning` (a virtual row scrolled out of view whose drag goes on), and then
 * lets the drag finish first).
 */
export function attachPointerDrag(el: HTMLElement, options: IPointerDragOptions) {
  let releaseSelection: (() => void) | undefined
  let stopDrag: (() => void) | undefined
  let preview: DragPreview | undefined
  let scroll: ReturnType<typeof createAutoScroll> | undefined
  let point: IDragPoint = { x: 0, y: 0 }
  let released = false
  // Gives up a pending touch hold.
  let stopHold: (() => void) | undefined
  let scrollBlocked = false
  // Whether the press became a drag: one that lifts before the threshold ends without a drop.
  let started = false

  // Any scroll during the drag (the wheel, auto-scroll) moves the content under a still pointer: find the target again.
  let scrollFrame = 0
  const onAnyScroll = () => {
    cancelAnimationFrame(scrollFrame)
    scrollFrame = requestAnimationFrame(() => options.onMove(point))
  }

  function finish() {
    cancelAnimationFrame(scrollFrame)
    document.removeEventListener('scroll', onAnyScroll, { capture: true })
    stopDrag = undefined
    scroll?.stop()
    scroll = undefined
    preview?.remove()
    preview = undefined
    releaseSelection?.()
    releaseSelection = undefined

    if (scrollBlocked) {
      scrollBlocked = false
      el.ownerDocument.removeEventListener('touchmove', preventScroll)
    }

    if (released) {
      el.removeEventListener('pointerdown', onPointerDown)
    }
  }

  function onPointerDown(down: PointerEvent) {
    const modified = down.ctrlKey || down.metaKey || down.shiftKey || down.altKey

    if (down.button !== 0 || modified || stopDrag || stopHold || !(options.accepts?.(down) ?? true)) {
      return
    }

    if (down.pointerType === 'touch' && options.touchHold) {
      holdThenDrag(down, options.touchHold)
    } else {
      startDrag(down)
    }
  }

  // The finger has to rest first: moving away, lifting or the browser taking the pointer (a scroll) gives up.
  function holdThenDrag(down: PointerEvent, delay: number) {
    const doc = el.ownerDocument

    const onMove = (event: PointerEvent) => {
      const moved = Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY)

      if (event.pointerId === down.pointerId && moved > HOLD_TOLERANCE) {
        giveUp()
      }
    }

    const onLift = (event: PointerEvent) => {
      if (event.pointerId === down.pointerId) {
        giveUp()
      }
    }

    const timer = setTimeout(() => {
      giveUp()
      scrollBlocked = true
      doc.addEventListener('touchmove', preventScroll, { passive: false })
      startDrag(down)
    }, delay)

    function giveUp() {
      clearTimeout(timer)
      doc.removeEventListener('pointermove', onMove)
      doc.removeEventListener('pointerup', onLift)
      doc.removeEventListener('pointercancel', onLift)
      stopHold = undefined
    }

    doc.addEventListener('pointermove', onMove)
    doc.addEventListener('pointerup', onLift)
    doc.addEventListener('pointercancel', onLift)
    stopHold = giveUp
  }

  function startDrag(down: PointerEvent) {
    stopDrag = bindDrag(el, down, {
      threshold: dragThreshold,
      cancelOnEscape: true,
      onStart: () => {
        point = { x: down.clientX, y: down.clientY }

        if (options.onStart?.(point) === false) {
          stopDrag = undefined
          finish()

          return false
        }

        started = true
        getSelection()?.removeAllRanges()
        releaseSelection = lockSelection(el.ownerDocument)

        if (options.preview !== false) {
          preview = bindDragPreview(options.preview?.() ?? el, point)
          // A virtual row's own transform would offset the copy, which sits at the row's box already.
          preview.el.style.transform = 'none'
          preview.el.style.boxShadow = 'var(--shadow-lg, 0 10px 15px -3px rgb(0 0 0 / 0.1))'
          options.decorate?.(preview.el)
        }

        scroll = createAutoScroll({ edge: 40, speed: 12, ignore: () => preview?.el })
        document.addEventListener('scroll', onAnyScroll, { capture: true, passive: true })
      },
      onMove: ({ x, y }) => {
        point = { x, y }
        preview?.move(x, y)
        const scroller = options.scroller?.()
        const edge = toEdge(point, scroller)
        const box = options.autoScrollAxis === 'y' ? scroller?.getBoundingClientRect() : undefined

        scroll?.update(box ? box.left + box.width / 2 : edge.x, edge.y)
        options.onMove(point)
      },
      onEnd: (_event, canceled) => {
        const dragged = started
        started = false
        finish()

        if (dragged) {
          options.onEnd(canceled, point)
        }
      },
    })
  }

  function cancel() {
    stopHold?.()

    if (!stopDrag) {
      return
    }

    const stop = stopDrag
    const dragged = started
    started = false
    finish()
    stop()

    if (dragged) {
      options.onEnd(true, point)
    }
  }

  el.addEventListener('pointerdown', onPointerDown)

  return {
    cancel,
    release: (keepRunning = false) => {
      released = true
      stopHold?.()

      if (!stopDrag) {
        el.removeEventListener('pointerdown', onPointerDown)
      } else if (!keepRunning || !started) {
        cancel()
      }
    },
  }
}
