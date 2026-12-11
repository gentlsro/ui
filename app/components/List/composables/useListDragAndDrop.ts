// Types
import type { IListItem } from '../types/list-item.type'
import type { IListDragMeta } from '../types/list-drag-meta.type'
import type { IListEmitFncs } from '../types/list-emit-fncs.type'

// Functions
import { getElementSize } from '#layers/utilities/app/functions/get-element-size'

import { getListItemKey } from '../functions/helpers'
import { attachPointerDrag } from '../../../functions/pointer-drag'
import type { IDragPoint } from '../../../functions/pointer-drag'

/**
 * The rows a dragged row can land next to: the options and the group headers. Only the ones carrying `data-id`: the
 * VirtualScroller's own row wrapper is also `data-slot="row"`, and a pointer in the gap around the List row inside it
 * would otherwise match the wrapper, which names no item.
 */
const LIST_ROW_SELECTOR = '[data-slot="row"][data-id], [data-slot="group"][data-id]'

type IConfig = {
  listEl: Readonly<Ref<{ element?: HTMLElement | null } | undefined>>
  items: Ref<IItem[]>
  listItems: Readonly<Ref<Array<IListItem | IGroupRow>>>
  draggedItem: Ref<IListItem | undefined>
  dragMeta: Ref<IListDragMeta>
  itemKey: Readonly<Ref<string>>
  onItemMoved: IListEmitFncs['itemMoved']
}

export function useListDragAndDrop(config: IConfig) {
  const { listEl, items, listItems, draggedItem, dragMeta, itemKey, onItemMoved } = config

  // Utils
  let lastY = 0
  let moveFrame = 0
  let resetFrame = 0
  let stopResetWatch: (() => void) | undefined
  let cancelActiveDrag: (() => void) | undefined

  function cancelPendingTransformReset() {
    cancelAnimationFrame(resetFrame)
    resetFrame = 0
    stopResetWatch?.()
    stopResetWatch = undefined
  }

  function clearRowTransforms(listElDom?: HTMLElement | null) {
    cancelPendingTransformReset()

    const el = listElDom ?? listEl.value?.element

    if (!el) {
      return
    }

    el.querySelectorAll<HTMLElement>('.content-row').forEach(row => {
      row.style.transition = ''
      row.style.setProperty('--translate3D', '0, 0, 0')
    })
  }

  // The List owns the active session even while virtualization recycles its source row.
  onBeforeUnmount(() => {
    cancelPendingTransformReset()
    cancelActiveDrag?.()
  })
  watch([listEl, listItems], ([scroller, rows], [previousScroller]) => {
    if (cancelActiveDrag && (scroller !== previousScroller
      || !rows.some(row => row.id === draggedItem.value?.id))) {
      cancelActiveDrag()
    }
  }, { flush: 'post' })

  function handleDragStart(payload: { item: IListItem, el: HTMLElement }) {
    const listElDom = listEl.value?.element
    cancelPendingTransformReset()

    draggedItem.value = payload.item
    dragMeta.value = {
      ...dragMeta.value,
      sourceRect: getElementSize(payload.el).total,
      sourceEl: payload.el,
    }

    if (listElDom && !dragMeta.value.isVirtualScroll) {
      const items = listElDom.querySelectorAll<HTMLElement>('.content-row')

      items.forEach(item => {
        item.style.transition = 'transform 125ms linear'
        item.style.setProperty('--translate3D', '0, 0, 0')
      })
    }
  }

  function handleDragMove(ev: IDragPoint, delta = 0) {
    const { x, y } = ev
    lastY = y
    const elements = document.elementsFromPoint(x, y)
    const listElDom = listEl.value?.element

    if (!listElDom || !draggedItem.value) {
      return
    }

    const draggedOverItem = elements.find((el): el is HTMLElement => {
      return el instanceof HTMLElement && listElDom.contains(el) && el.matches(LIST_ROW_SELECTOR)
    })
    const draggedOverContentRow = draggedOverItem?.closest<HTMLElement>('.content-row')

    if (!draggedOverItem || !draggedOverContentRow) {
      return
    }

    // If we're over a previous item, we don't do anything
    const draggedOverItemId = draggedOverItem?.dataset.id
    const isDraggedOverSameItem = draggedOverItemId === dragMeta.value?.target?.id
    const isSelf = draggedOverItemId === String(draggedItem.value?.id)
    const {
      y: draggedOverItemY,
      height: draggedOverItemHeight,
    } = draggedOverItem.getBoundingClientRect()

    let isAbove = y <= (draggedOverItemY + draggedOverItemHeight / 2)

    if (!dragMeta.value.isVirtualScroll && delta) {
      const isMovingUp = delta < 0

      if (isMovingUp && !isAbove) {
        isAbove = y <= (draggedOverItemY + draggedOverItemHeight / 4 * 3)
      } else if (!isMovingUp && isAbove) {
        isAbove = y <= (draggedOverItemY + draggedOverItemHeight / 4)
      }
    }

    const isSamePlacement = dragMeta.value?.placement === (isAbove ? 'above' : 'below')
    const isSame = isDraggedOverSameItem && isSamePlacement

    if (isSelf || isSame || !draggedOverItem || !draggedItem.value) {
      return
    }

    const t = draggedOverContentRow
    const target = listItems.value.find(item => String(item.id) === draggedOverItemId)

    // A row the List does not know (yet) keeps the last target: dropping must never lose it
    if (!target) {
      return
    }

    const targetIdx = Number(t.getAttribute('data-idx'))

    // Keep the drop target current even if the pointer is released before the next frame.
    dragMeta.value.placement = isAbove ? 'above' : 'below'
    dragMeta.value.targetEl = t
    dragMeta.value.target = target

    cancelAnimationFrame(moveFrame)
    moveFrame = requestAnimationFrame(() => {
      if (!draggedItem.value || !t.isConnected || listEl.value?.element !== listElDom) {
        return
      }

      // When virtual scroll is used, we use the drop indicator
      if (dragMeta.value.isVirtualScroll) {
        const computedStyle = getComputedStyle(t)
        const tHeight = +computedStyle.getPropertyValue('--rowHeight')
        const tTranslateY = +computedStyle.getPropertyValue('--translateY')

        dragMeta.value.dropIndicatorCSS = Object.assign(
          {},
          dragMeta.value.dropIndicatorCSS,
          { '--translateY': isAbove ? (tTranslateY) : `${tTranslateY + tHeight}` },
        )
      }

      // Otherwise, we animate the changes through the translate3d property
      else if (!isNil(draggedItem.value?.index)) {
        let moveSelf = 0

        // Moving up
        if (targetIdx < draggedItem.value!.index) {
          const [idxStart, idxEnd] = [isAbove ? targetIdx : targetIdx + 1, draggedItem.value!.index]

          listItems.value.forEach((item, idx) => {
            const isPreceedingItem = idx >= idxStart && idx < idxEnd
            const el = listElDom.querySelector<HTMLElement>(`[data-id="${item.id}"]`)
              ?.closest<HTMLElement>('.content-row')

            if (isPreceedingItem && el) {
              el.style.setProperty('--translate3D', `0, ${dragMeta.value.sourceRect?.height}px, 0`)

              const computedStyle = getComputedStyle(el)
              const elHeight = +computedStyle.getPropertyValue('--rowHeight')
              moveSelf -= elHeight
            } else if (el) {
              el.style.setProperty('--translate3D', '0, 0, 0')
            }
          })
        }

        // Moving down
        else {
          const [idxStart, idxEnd] = [draggedItem.value!.index + 1, isAbove ? targetIdx : targetIdx + 1]

          listItems.value.forEach((item, idx) => {
            const isFollowingItem = idx >= idxStart && idx < idxEnd
            const el = listElDom.querySelector<HTMLElement>(`[data-id="${item.id}"]`)
              ?.closest<HTMLElement>('.content-row')

            if (isFollowingItem && el) {
              el.style.setProperty('--translate3D', `0, -${dragMeta.value.sourceRect?.height}px, 0`)

              const computedStyle = getComputedStyle(el)
              const elHeight = +computedStyle.getPropertyValue('--rowHeight')
              moveSelf += elHeight
            } else if (el) {
              el.style.setProperty('--translate3D', '0, 0, 0')
            }
          })
        }

        // Move the item itself
        const selfDom = listElDom.querySelector<HTMLElement>(`[data-id="${draggedItem.value?.id}"]`)
          ?.closest<HTMLElement>('.content-row')
        if (selfDom) {
          selfDom.style.setProperty('--translate3D', `0, ${moveSelf}px, 0`)
        }
      }
    })
  }

  /** The drag ended at `point`; `point` is undefined when it was canceled, which moves nothing. */
  function handleDragEnd(point?: IDragPoint) {
    // Resolve the release position before committing: the last move may not have been handled yet.
    if (point) {
      handleDragMove(point)
    }

    cancelAnimationFrame(moveFrame)

    const targetId = dragMeta.value.target?.id
    const fromIdx = items.value.findIndex(item => {
      return getListItemKey(item, itemKey.value) === draggedItem.value?.id
    })

    let toIdx = items.value.findIndex(item => {
      return getListItemKey(item, itemKey.value) === targetId
    })

    // We need to adjust the `toIdx` based on the direction and placement
    const isMovedUp = toIdx < fromIdx

    if (isMovedUp && dragMeta.value.placement === 'below') {
      toIdx = toIdx + 1
    } else if (!isMovedUp && dragMeta.value.placement === 'above') {
      toIdx = toIdx - 1
    }

    const didMove = !!(point && !isNil(targetId) && fromIdx >= 0 && toIdx >= 0 && fromIdx !== toIdx)
    const wasVirtual = !!dragMeta.value.isVirtualScroll

    if (point && !isNil(targetId) && fromIdx >= 0 && toIdx >= 0) {
      items.value = moveItem(items.value, fromIdx, toIdx)
      onItemMoved(draggedItem.value!.ref, items.value)
    }

    // Reset dragging
    draggedItem.value = undefined
    dragMeta.value = {
      targetEl: undefined,
      target: undefined,
      placement: undefined,
      dropIndicatorCSS: undefined,
      sourceEl: undefined,
    }

    const listElDom = listEl.value?.element

    if (!listElDom) {
      return
    }

    if (!didMove || wasVirtual) {
      clearRowTransforms(listElDom)

      return
    }

    // Remove transitions right away, then clear `--translate3D` in the same DOM flush
    // that commits the reordered `listItems` so rows never bounce back for a frame.
    listElDom.querySelectorAll<HTMLElement>('.content-row').forEach(row => {
      row.style.transition = ''
    })

    cancelPendingTransformReset()
    stopResetWatch = watch(listItems, () => {
      stopResetWatch = undefined
      nextTick(() => clearRowTransforms(listElDom))
    }, { once: true, flush: 'post' })

    // Safety fallback if a consumer blocks or skips the `listItems` update.
    resetFrame = requestAnimationFrame(() => {
      resetFrame = requestAnimationFrame(() => {
        clearRowTransforms(listElDom)
      })
    })
  }

  function createDraggable(payload: {
    el: HTMLElement
    containerEl: HTMLElement
    itemId: IListItem['id']
    moveHandleEl: HTMLElement
    canDrag: () => boolean
    onDragStart: () => void
    onDragEnd: () => void
  }) {
    const { el, containerEl, itemId, moveHandleEl, canDrag, onDragStart, onDragEnd } = payload

    const drag = attachPointerDrag(moveHandleEl, {
      preview: () => el,
      scroller: () => containerEl,
      // The copy is in dragging state for as long as it exists
      decorate: copy => copy.classList.add('ghost', 'dragging'),
      onStart: point => {
        if (!canDrag()) {
          return false
        }

        cancelActiveDrag?.()
        cancelActiveDrag = drag.cancel
        // The VirtualScroller marks a virtualizing root with `data-virtual`
        dragMeta.value.isVirtualScroll = !!listEl.value?.element?.hasAttribute('data-virtual')
        onDragStart()
        lastY = point.y
        const item = listItems.value.find(item => item.id === itemId) as IListItem

        handleDragStart({ item, el })
      },
      onMove: point => handleDragMove(point, point.y - lastY),
      onEnd: (canceled, point) => {
        cancelActiveDrag = undefined
        handleDragEnd(canceled ? undefined : point)
        onDragEnd()
      },
    })

    // `keepActive`: a virtual row scrolled out of view lets its running drag finish.
    return (keepActive = false) => drag.release(keepActive)
  }

  return {
    handleDragStart,
    handleDragMove,
    handleDragEnd,
    createDraggable,
  }
}
