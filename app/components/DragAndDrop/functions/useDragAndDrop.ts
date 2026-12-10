// Types
import type { IDndState } from '../types/drag-and-drop-state.type'
import type { DragEndFnc } from '../types/drag-end-fnc.type'
import type { DragStartFnc } from '../types/drag-start-fnc.type'
import type { IDraggedItem } from '../types/dragged-item.type'
import type { IDragPoint } from '../../../functions/pointer-drag'

// Functions
import { attachPointerDrag } from '../../../functions/pointer-drag'

const draggedItemKey = Symbol('draggedItem')
const onDragStartKey = Symbol('onDragStart')
const onDragEndKey = Symbol('onDragEnd')
const onDragCancelKey = Symbol('onDragCancel')
const dndStateKey = Symbol('dndState')

// Constants
/** How long (ms) a finger rests on an item before it drags; a finger that moves sooner scrolls the list. */
const TOUCH_HOLD = 250

type IDraggableEl = HTMLElement & { 'get-item'?: () => any }

type IContainerEl = HTMLElement & {
  getParent?: () => IItem | undefined
  moveItem?: (fromIdx: number, toIdx: number) => void
  insertItem?: (idx: number, item: any) => void
  removeItem?: (item: any) => void
}

// Helpers
function getContainerAt(point: IDragPoint) {
  return document.elementsFromPoint(point.x, point.y)
    .find(el => el.getAttribute('data-draggable-container')) as IContainerEl | undefined
}

function canDropIntoContainer(
  sourceEl: HTMLElement | null | undefined,
  targetEl: HTMLElement | null | undefined,
) {
  if (!sourceEl || !targetEl) {
    return false
  }

  if (sourceEl === targetEl) {
    return true
  }

  const sourceGroup = sourceEl.getAttribute('data-drag-group')
  const targetGroup = targetEl.getAttribute('data-drag-group')

  // If either container declares a drag group, cross-container drops require an exact match
  if (sourceGroup || targetGroup) {
    return sourceGroup === targetGroup
  }

  return true
}

/**
 * Drag and drop between `DraggableContainer`s on ui-sdk's drag building blocks (`attachPointerDrag`). The pointer
 * engine (the 3 px threshold, the copy in the top layer, auto-scroll, Escape, the touch hold) is the one of List,
 * Tree, QueryBuilder and the Pivot configuration; the hit-testing and the live reordering of the DOM stay here.
 *
 * During a drag the dragged element itself moves between the items (and containers) under the pointer; on the drop it
 * goes back where it was and the containers' models move the item (`moveItem`, or `insertItem` and `removeItem`), so
 * the framework renders the change.
 */
export function useDragAndDrop<T = IItem>(
  options: {
    direction?: 'vertical' | 'horizontal'
    onDragStartFnc?: DragStartFnc<T>
    canDrop?: (item: IDraggedItem<T>) => boolean

    onDragEndFnc?: DragEndFnc<T>
    onDragCancelFnc?: () => void
  } | undefined,
  containerEl: Readonly<Ref<HTMLElement | null | undefined>>,
) {
  const {
    onDragStartFnc = () => {},
    onDragEndFnc = () => {},
    onDragCancelFnc = () => {},
  } = options ?? {}

  // Provide/Inject
  const draggedItem = injectStrict<Ref<IDraggedItem<T> | undefined>>(draggedItemKey, ref(undefined))
  const dndState = injectStrict<IDndState>(dndStateKey, reactive({}))
  const onDragStart = injectStrict<DragStartFnc<T>>(onDragStartKey, onDragStartFnc)
  const onDragEnd = injectStrict<DragEndFnc<T>>(onDragEndKey, onDragEndFnc)
  const onDragCancel = injectStrict<() => void>(onDragCancelKey, onDragCancelFnc)

  provide(draggedItemKey, draggedItem)
  provide(dndStateKey, dndState)

  // We only want to provide if we get the values from the options
  if (options?.onDragStartFnc) {
    provide(onDragStartKey, onDragStart)
  }

  if (options?.onDragEndFnc) {
    provide(onDragEndKey, onDragEnd)
  }

  if (options?.onDragCancelFnc) {
    provide(onDragCancelKey, onDragCancel)
  }

  // Layout
  // The press that may become a drag, until it does
  let pressed: { down: PointerEvent, itemEl: IDraggableEl, containerEl: IContainerEl } | undefined
  let hasMoved = false

  // The node after the dragged item when the drag started. For the last item
  // this is the list's trailing render anchor, which the rollback must keep
  // after the item so later list updates render in model order.
  let originalNextSibling: Node | null = null

  // Pointer
  let drag: ReturnType<typeof attachPointerDrag> | undefined

  watch(containerEl, el => {
    drag?.release()
    drag = el ? attach(el) : undefined
  }, { immediate: true, flush: 'post' })

  onBeforeUnmount(() => {
    drag?.release()
    drag = undefined
  })

  function attach(el: HTMLElement) {
    return attachPointerDrag(el, {
      touchHold: TOUCH_HOLD,
      accepts: down => {
        const target = down.target as HTMLElement | null
        const itemEl = target?.closest?.('[data-draggable-item]') as IDraggableEl | null

        // A press in a nested container belongs to that container (its own drag runs)
        if (!itemEl || itemEl.closest('[data-draggable-container]') !== el) {
          return false
        }

        pressed = { down, itemEl, containerEl: el }

        return true
      },
      preview: () => pressed?.itemEl ?? el,
      scroller: () => dndState.targetContainerEl ?? el,
      onStart: point => handleDragStart(point),
      onMove: point => handleDragMove(point),
      decorate: copy => {
        copy.removeAttribute('data-dragged')
        copy.style.opacity = '0.8'
        copy.style.rotate = '5deg'
      },
      onEnd: canceled => {
        if (canceled) {
          cancelDrag()
        } else {
          handleDragEnd()
        }
      },
    })
  }

  function handleDragStart(point: IDragPoint) {
    if (!pressed) {
      return false
    }

    const { down, itemEl, containerEl } = pressed
    const item: T = itemEl['get-item']?.()

    const shouldPrevent = onDragStart({ el: itemEl, item, dndState, event: down })

    if (shouldPrevent === true) {
      pressed = undefined

      return false
    }

    dndState.draggedEl = itemEl
    dndState.draggedContainerEl = containerEl
    dndState.draggedElInitialIdx = Array.from(containerEl.children).indexOf(itemEl)
    originalNextSibling = itemEl.nextSibling

    // Remove horizontal scroll from the html
    document.documentElement.style.overflowX = 'hidden'

    hasMoved = true
    itemEl.setAttribute('data-dragged', '')
    draggedItem.value = { ref: item, pos: point }
  }

  // Runs once a frame at most (the engine batches the moves), and for the last move before the release
  function handleDragMove(point: IDragPoint) {
    const _draggedItem = toValue(draggedItem)

    if (!_draggedItem || !hasMoved) {
      return
    }

    _draggedItem.pos = point

    const hitContainer = getContainerAt(point)
    if (hitContainer) {
      if (!canDropIntoContainer(dndState.draggedContainerEl, hitContainer)) {
        return
      }

      dndState.targetContainerEl = hitContainer
    }

    handleDragOverContainer(_draggedItem)
  }

  async function handleDragEnd() {
    if (!dndState.draggedEl || !dndState.draggedContainerEl || !hasMoved) {
      return
    }

    // Releasing directly over an incompatible group container cancels the drag cleanly
    const releaseContainer = draggedItem.value ? getContainerAt(draggedItem.value.pos) : undefined
    if (releaseContainer && !canDropIntoContainer(dndState.draggedContainerEl, releaseContainer)) {
      cancelDrag()

      return
    }

    // (The engine ran the last move already; a release outside every container keeps the last target found)
    if (!dndState.targetContainerEl) {
      cancelDrag()

      return
    }

    let isSamePosition = dndState.draggedContainerEl === dndState.targetContainerEl
    const selfIdx = Array.from(dndState.draggedContainerEl.children).indexOf(dndState.draggedEl)

    isSamePosition = isSamePosition && dndState.draggedElInitialIdx === selfIdx

    const isNoDrop = dndState.targetContainerEl.hasAttribute('data-no-drop')

    if (isNoDrop || isSamePosition) {
      cancelDrag()

      return
    }

    // Handle the drag result
    if (draggedItem.value) {
      const targetChildren = Array.from(dndState.targetContainerEl.children)
      dndState.toIdx = targetChildren.indexOf(dndState.draggedEl)

      const previousItemEl = targetChildren[dndState.toIdx - 1] as IDraggableEl | undefined
      const previousItem = previousItemEl?.['get-item']?.()

      const nextItemEl = targetChildren[dndState.toIdx + 1] as IDraggableEl | undefined
      const nextItem = nextItemEl?.['get-item']?.()

      const continueDrag = await onDragEnd({
        siblingItem: previousItem ?? nextItem,
        item: draggedItem.value,
        toIdx: dndState.toIdx,

        from: (dndState.draggedContainerEl as IContainerEl)?.getParent?.() ?? undefined as any,
        to: (dndState.targetContainerEl as IContainerEl)?.getParent?.() ?? undefined as any,

        moveDirection: previousItem ? 'down' : 'up',

        cancelDrag,

        dndState,
      })

      if (continueDrag === false) {
        return
      }

      commitDrag()
    }

    reset()
  }

  function handleDragOverContainer(draggedItem: IDraggedItem<T>) {
    if (
      !dndState.targetContainerEl
      || !dndState.draggedContainerEl
    ) {
      return
    }

    const direction = dndState.targetContainerEl.getAttribute('data-orientation')
      ?? options?.direction
      ?? 'vertical'

    const isNoDrop = dndState.targetContainerEl?.hasAttribute('data-no-drop')

    if (isNoDrop) {
      return
    }

    // DOM manipulation
    const targetContainerChildren = Array.from(dndState.targetContainerEl.children)
    const children = targetContainerChildren.map(el => {
      const rect = el.getBoundingClientRect()

      return { el, rect }
    })

    // Hovering over self
    const {
      x: draggedElX = 0,
      width: draggedElWidth = 0,
      y: draggedElY = 0,
      height: draggedElHeight = 0,
    } = dndState.draggedEl?.getBoundingClientRect() ?? {}

    const isInsideSelf = draggedItem.pos.y > draggedElY && draggedItem.pos.y < draggedElY + draggedElHeight
      && draggedItem.pos.x > draggedElX && draggedItem.pos.x < draggedElX + draggedElWidth

    if (isInsideSelf || !dndState.draggedEl) {
      return
    }

    // Find the index of the dragged item in the container
    const isHorizontal = direction === 'horizontal'
    const pos = isHorizontal ? draggedItem.pos.x : draggedItem.pos.y
    const middle = (rect: DOMRect) => isHorizontal
      ? rect.x + rect.width / 2
      : rect.y + rect.height / 2

    let idx = children.findIndex(child => pos < middle(child.rect))
    idx = idx === -1 ? children.length - 1 : idx

    const isLast = idx === children.length - 1
    const isPastLast = children.length === 0 || middle(children[idx]!.rect) < pos

    if (isLast && isPastLast) {
      dndState.targetContainerEl.append(dndState.draggedEl)
    } else {
      dndState.targetContainerEl.insertBefore(dndState.draggedEl, children[idx]!.el)
    }
  }

  function commitDrag() {
    if (draggedItem.value) {
      // Return the draged item to its original position
      const isSameContainer = dndState.draggedContainerEl === dndState.targetContainerEl
      const targetContainerEl = dndState.targetContainerEl as IContainerEl | null | undefined
      const draggedContainerEl = dndState.draggedContainerEl as IContainerEl | null | undefined

      // We need to rollback the changes to make sure we don't mess up
      // the Vue internals
      rollbackToOriginalPosition()

      // When moving within the same container, we need to `move` the item;
      // otherwise remove it from the old container and insert into the new one
      if (isSameContainer) {
        targetContainerEl?.moveItem?.(dndState.draggedElInitialIdx!, dndState.toIdx!)
      } else {
        targetContainerEl?.insertItem?.(dndState.toIdx!, draggedItem.value.ref)
        draggedContainerEl?.removeItem?.(draggedItem.value.ref)
      }
    }

    draggedItem.value = undefined
  }

  function rollbackToOriginalPosition() {
    const containerEl = dndState.draggedContainerEl
    const draggedEl = dndState.draggedEl

    // Make sure we have everything we neeed for the rollback
    const hasEverythingNeeded = dndState.draggedElInitialIdx !== undefined
      && !isNil(containerEl)
      && dndState.targetContainerEl !== undefined
      && !isNil(draggedEl)

    if (!hasEverythingNeeded) {
      return
    }

    // A move within the container commits from the index the item was dropped at
    if (containerEl === dndState.targetContainerEl) {
      dndState.toIdx = Array.from(containerEl.children).indexOf(draggedEl)
    }

    // Put the item back before the node that followed it when the drag started.
    // Element indexes miss non-element nodes: a drop below the last item lands
    // after the list's trailing render anchor while keeping its index, and
    // later list updates would then render above it.
    const isSiblingInContainer = originalNextSibling?.parentNode === containerEl

    // The list may have re-rendered that sibling away during an async drop;
    // the element now at the original index is the closest fallback then
    const fallbackSibling = Array.from(containerEl.children)
      .filter(el => el !== draggedEl)[dndState.draggedElInitialIdx!] ?? null

    containerEl.insertBefore(
      draggedEl,
      isSiblingInContainer ? originalNextSibling : fallbackSibling,
    )
  }

  // Ends the drag as canceled: the item goes back where it was, nothing is committed
  let isCanceling = false

  function cancelDrag() {
    if (isCanceling) {
      return
    }

    // A running pointer drag ends too (it reports back here: `isCanceling` ignores that)
    isCanceling = true
    drag?.cancel()
    isCanceling = false

    onDragCancel?.()

    if (draggedItem.value && dndState.draggedEl) {
      rollbackToOriginalPosition()
    }

    reset()
  }

  function reset() {
    draggedItem.value = undefined
    dndState.draggedEl?.removeAttribute('data-dragged')
    // A later drag must not drop into the previous drag's container
    dndState.targetContainerEl = undefined
    originalNextSibling = null
    document.documentElement.style.overflowX = ''
    pressed = undefined
    hasMoved = false
  }

  return {
    draggedItem,
    onDragStart,
    onDragEnd,
    cancelDrag,
    commitDrag,
  }
}
