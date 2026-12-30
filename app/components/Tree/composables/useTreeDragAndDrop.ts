// Types
import type { ITreeNode } from '../types/tree-node.type'
import type { ITreeNodeMeta } from '../types/tree-node-meta.type'
import type { ITreeDragMeta } from '../types/tree-drag-meta.type'
import type { ITreeProps } from '../types/tree-props.type'

// Functions
import { attachPointerDrag } from '../../../functions/pointer-drag'
import type { IDragPoint } from '../../../functions/pointer-drag'

/** The running drag, for Escape to stop (as canceled). */
export type ITreeActiveDrag = { stop: () => void }

type IConfig<T extends IItem> = {
  treeEl: Ref<HTMLElement | undefined>
  scrollerEl: Readonly<Ref<{ element?: HTMLElement | null } | undefined>>
  draggedNode: Ref<ITreeNode<T> | undefined>
  dragMeta: Ref<ITreeDragMeta<T>>
  cancelDrag: Ref<boolean>
  activeDraggable: Ref<ITreeActiveDrag | null>
  nodeById: Readonly<Ref<Record<string, ITreeNode<T>>>>
  nodeMetaById: Ref<Record<string, ITreeNodeMeta>>
  dndConfig: Ref<ITreeProps<T>['dndConfig']>
  childrenKey: Readonly<Ref<string>>
  expandNode: (node: ITreeNode<T>) => void
  isNodeCollapsed: (nodeId: ITreeNode['id']) => boolean
  onMove: (node: ITreeNode<T>, meta: ITreeDragMeta<T>) => void
}

export function useTreeDragAndDrop<T extends IItem>(config: IConfig<T>) {
  const {
    treeEl,
    scrollerEl,
    draggedNode,
    dragMeta,
    cancelDrag,
    activeDraggable,
    nodeById,
    dndConfig,
    nodeMetaById,
    childrenKey,
    expandNode,
    isNodeCollapsed,
    onMove,
  } = config

  // Utils
  let cancelActiveDrag: (() => void) | undefined

  onBeforeUnmount(() => {
    cancelActiveDrag?.()
    document.body.classList.remove('cursor-grabbing')
  })
  watch([scrollerEl, nodeById], ([scroller, nodes], [previousScroller]) => {
    if (cancelActiveDrag && (scroller !== previousScroller
      || !nodes[draggedNode.value?.id ?? ''])) {
      cancelActiveDrag()
    }
  }, { flush: 'post' })
  let shouldMove = true
  let isOutside = false

  // Hover-to-expand collapsed folders
  let hoverExpandTimer: ReturnType<typeof setTimeout> | null = null
  let hoverExpandTargetId: string | number | null = null

  function startHoverExpandTimer(node: ITreeNode<T>) {
    if (hoverExpandTargetId === node.id) {
      return
    }

    clearHoverExpandTimer()

    hoverExpandTargetId = node.id
    hoverExpandTimer = setTimeout(() => {
      expandNode(node)
    }, 800)
  }

  function clearHoverExpandTimer() {
    if (hoverExpandTimer) {
      clearTimeout(hoverExpandTimer)
      hoverExpandTimer = null
    }

    hoverExpandTargetId = null
  }

  function isOverTree(elements: Element[]) {
    return !!treeEl.value && elements.includes(treeEl.value)
  }

  /**
   * The node of the nearest row, for a point between two rows or in the indent beside one. Undefined outside the
   * rows: the empty area below them is a drop at the root
   */
  function findNearestNode({ x, y }: IDragPoint) {
    const scroller = scrollerEl.value?.element
    const bounds = scroller?.getBoundingClientRect()

    if (!scroller || !bounds || x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom) {
      return
    }

    const rows = [...scroller.querySelectorAll<HTMLElement>('.content-row')]
      .map(el => ({ node: el.querySelector<HTMLElement>('.tree-node'), rect: el.getBoundingClientRect() }))
      .filter(row => row.node)

    if (!rows.some(({ rect }) => rect.top <= y) || !rows.some(({ rect }) => rect.bottom >= y)) {
      return
    }

    const getDistance = ({ rect }: typeof rows[number]) => Math.max(rect.top - y, y - rect.bottom, 0)

    return rows.reduce((nearest, row) => getDistance(row) < getDistance(nearest) ? row : nearest).node ?? undefined
  }

  function reportDragOutside(elements: Element[], position: { x: number, y: number }) {
    const onDragOutside = dndConfig.value?.onDragOutside
    if (!onDragOutside || !draggedNode.value) {
      return
    }

    const isOutsideNow = !isOverTree(elements)
    if (isOutsideNow) {
      onDragOutside({ phase: 'move', draggedNode: draggedNode.value, ...position })
    } else if (isOutside) {
      onDragOutside({ phase: 'return', draggedNode: draggedNode.value, ...position })
    }
    isOutside = isOutsideNow
  }

  function handleDragStart(payload: { item: ITreeNode<T>, el: HTMLElement }) {
    isOutside = false
    draggedNode.value = payload.item
    dragMeta.value = {
      ...dragMeta.value,
      sourceEl: payload.el,
      sourceRect: payload.el.getBoundingClientRect(),
    }
  }

  function handleDragMove(ev: IDragPoint) {
    const { x, y } = ev
    const elements = document.elementsFromPoint(x, y)
    shouldMove = true
    reportDragOutside(elements, { x, y })

    const draggedOverItem = elements.find((el): el is HTMLElement => {
      return el instanceof HTMLElement && !!treeEl.value?.contains(el) && el.classList.contains('tree-node')
    }) ?? findNearestNode(ev)
    const draggedOverContentRow = draggedOverItem?.closest<HTMLElement>('.content-row')

    const draggedOverItemId = draggedOverItem?.dataset.id
    const draggedOverItemPath = draggedOverItem?.dataset.path
    const isDraggedOverSameItem = draggedOverItemId === dragMeta.value?.target?.id
    const isSelf = draggedOverItemId === String(draggedNode.value?.id)
    const sourcePath = nodeMetaById.value[draggedNode.value?.id ?? '']?.path
    const isInsideSelf = !!sourcePath && draggedOverItemPath?.startsWith(`${sourcePath}.${childrenKey.value}.`)

    if (isSelf || isInsideSelf || !draggedNode.value) {
      clearHoverExpandTimer()
      dragMeta.value.target = null
      dragMeta.value.targetEl = undefined

      shouldMove = false

      return
    }

    if (!draggedOverItem) {
      clearHoverExpandTimer()
      dragMeta.value.targetEl = undefined
      dragMeta.value.target = null
      dragMeta.value.targetParent = { id: '__ROOT__' }
      dragMeta.value.dropAllowed = dndConfig.value?.canBeDropped?.({
        draggedNode: draggedNode.value,
        nodeById: nodeById.value,
        nodeMetaById: nodeMetaById.value,
      }) ?? true

      return
    }

    const {
      y: draggedOverItemY,
      height: draggedOverItemHeight,
    } = draggedOverItem.getBoundingClientRect()

    const isAbove = y <= (draggedOverItemY + draggedOverItemHeight / 2)
    const isSamePlacement = dragMeta.value?.placement === (isAbove ? 'above' : 'below')
    const isSame = isDraggedOverSameItem && isSamePlacement

    if (isSame || !draggedNode.value) {
      // shouldMove = false

      return
    }

    const t = draggedOverContentRow

    if (!t) {
      return
    }

    const targetId = draggedOverItem.dataset.id as string
    const treeNode = nodeById.value?.[targetId]

    const isDropAllowed = dndConfig.value?.canBeDropped?.({
      draggedNode: draggedNode.value!,
      targetNode: treeNode,
      placement: isAbove ? 'above' : 'below',
      nodeById: nodeById.value,
      nodeMetaById: nodeMetaById.value,
    }) ?? true

    if (!isDropAllowed) {
      clearHoverExpandTimer()
      dragMeta.value.dropAllowed = false
      dragMeta.value.target = null

      return
    } else {
      dragMeta.value.dropAllowed = true
    }

    dragMeta.value.placement = isAbove ? 'above' : 'below'
    dragMeta.value.target = treeNode

    if (dndConfig.value?.dropMode === 'place') {
      dragMeta.value.targetEl = t
    }

    // Drop mode = 'place'
    // = we use the drop indicator and placement (above or below)
    const targetNodeMeta = nodeMetaById.value[targetId]
    const computedStyle = getComputedStyle(t)
    const tHeight = +computedStyle.getPropertyValue('--rowHeight')
    const tTranslateY = +computedStyle.getPropertyValue('--translateY')

    dragMeta.value.dropIndicatorCSS = Object.assign(
      {},
      dragMeta.value.dropIndicatorCSS,
      {
        '--translateY': isAbove ? (tTranslateY) : `${tTranslateY + tHeight}`,
        '--left': `${((targetNodeMeta?.level ?? 0) + 1) * 12}px`,
      },
    )

    let parent: ITreeNode<T> | null | undefined

    if (dndConfig.value?.getParentNode) {
      parent = dndConfig.value?.getParentNode?.({
        dragMeta: dragMeta.value,
        draggedNode: draggedNode.value!,
        targetNode: treeNode,
        nodeById: nodeById.value,
        nodeMetaById: nodeMetaById.value,
        childrenKey: childrenKey.value,
      })
    } else if (!isNil(draggedOverItemId)) {
      parent = nodeById.value[draggedOverItemId]
    }

    if (parent) {
      dragMeta.value.targetParent = parent
    } else {
      dragMeta.value.targetParent = { id: '__ROOT__' }
    }

    // Hover-to-expand collapsed nodes
    const nodeToExpand = parent ?? treeNode

    if (nodeToExpand && isNodeCollapsed(nodeToExpand.id)) {
      startHoverExpandTimer(nodeToExpand)
    } else {
      clearHoverExpandTimer()
    }
  }

  /** The drag ended at `position`, dropped or `canceled` (Escape, the browser took the pointer, a release). */
  function handleDragEnd(canceled: boolean, position: IDragPoint) {
    // Resolve the release position before committing: the last move may not have been handled yet.
    if (!canceled) {
      handleDragMove(position)
    }

    clearHoverExpandTimer()

    const isDragOutOfTree = !isOverTree(document.elementsFromPoint(position.x, position.y))
    const isCancelled = canceled || cancelDrag.value
    const nodeOutside = isDragOutOfTree ? draggedNode.value : undefined
    const outsidePhase = isCancelled ? 'cancel' : 'drop'
    isOutside = false

    // Resolve the drag
    if (draggedNode.value && !isDragOutOfTree && shouldMove && !isCancelled && dragMeta.value.dropAllowed !== false) {
      onMove(draggedNode.value, { ...dragMeta.value })
    }

    cancelDrag.value = false

    // Clear immediately so a later frame cannot overwrite the next drag session.
    draggedNode.value = undefined
    dragMeta.value = {}

    // Report after cleanup, so a consumer callback cannot leave a live drag behind.
    if (nodeOutside) {
      dndConfig.value?.onDragOutside?.({ phase: outsidePhase, draggedNode: nodeOutside, ...position })
    }
  }

  function createDraggable(payload: {
    el: HTMLElement
    item: ITreeNode<T>
    getItem?: () => ITreeNode<T>
    onEnd?: () => void
  }) {
    const { el, item, getItem, onEnd } = payload
    const scrollElement = scrollerEl.value?.element
    if (!scrollElement) {
      return
    }

    const drag = attachPointerDrag(el, {
      scroller: () => scrollElement,
      // The copy is in dragging state for as long as it exists
      decorate: copy => copy.classList.add('ghost', 'dragging'),
      onStart: () => {
        if (!dndConfig.value?.enabled) {
          return false
        }

        cancelActiveDrag?.()
        cancelActiveDrag = drag.cancel
        scrollElement.dataset.dragging = ''
        document.body.classList.add('cursor-grabbing')
        activeDraggable.value = { stop: drag.cancel }
        handleDragStart({ item: getItem?.() ?? item, el })
      },
      onMove: handleDragMove,
      onEnd: (canceled, point) => {
        onEnd?.()
        delete scrollElement.dataset.dragging
        document.body.classList.remove('cursor-grabbing')
        activeDraggable.value = null
        cancelActiveDrag = undefined
        handleDragEnd(canceled, point)
      },
    })

    // `keepActive`: a virtual node scrolled out of view lets its running drag finish.
    return (keepActive = false) => drag.release(keepActive)
  }

  return {
    createDraggable,
  }
}
