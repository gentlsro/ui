// Store
import { selectNode } from '../functions/select-node'
import { useTreeStore } from '../stores/tree.store'
import { toggleNodeCollapse } from '../functions/toggle-node-collapse'

export function useTreeKeyboard() {
  // Store
  const uiStore = useUIStore()
  const { activeElement } = storeToRefs(uiStore)
  const store = useTreeStore()
  const {
    treeEl,
    scrollerEl,
    nodesVisible,
    nodeMetaById,
    nodeFocused,
    isNodeCollapsed,
    draggedNode,
    cancelDrag,
    activeDraggable,
  } = store

  const { focused } = useFocusWithin(treeEl)

  // Esc capture phase — fires before node @keydown handlers that call stopPropagation
  useEventListener(() => import.meta.client ? document : undefined, 'keydown', handleEscape, { capture: true })

  function handleEscape(ev: KeyboardEvent) {
    if (ev.key !== 'Escape') {
      return
    }

    if (draggedNode.value) {
      cancelDrag.value = true
      activeDraggable.value?.stop()
    }
  }

  // Tab is not handled: Tab and Shift+Tab move focus out of the tree natively
  onKeyStroke(
    ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'],
    handleKey,
  )

  whenever(
    () => !focused.value,
    () => nodeFocused.value = undefined,
  )

  function handleKey(ev: KeyboardEvent) {
    const _isActiveElementInput = uiStore.isActiveElementInput()
    const isActiveElementTreeSearch = _isActiveElementInput && !!activeElement.value?.closest('.tree-search')

    if (!nodesVisible.value || !focused.value || (_isActiveElementInput && !isActiveElementTreeSearch)) {
      return
    }

    // The search input keeps its caret keys
    if (isActiveElementTreeSearch && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight')) {
      return
    }

    const nodeMeta = nodeMetaById.value[nodeFocused.value?.id ?? '__empty__']
    const focusedNodeIdx = nodesVisible.value.findIndex(n => n.id === nodeFocused.value?.id)
    let nextIdx = focusedNodeIdx

    switch (ev.key) {
      // Move to the previous node
      case 'ArrowUp':
        ev.preventDefault()
        nextIdx = focusedNodeIdx > 0 ? focusedNodeIdx - 1 : nodesVisible.value.length - 1
        nodeFocused.value = nodesVisible.value[nextIdx]

        break

      // Move to the next node
      case 'ArrowDown':
        ev.preventDefault()
        nextIdx = focusedNodeIdx < nodesVisible.value.length - 1 ? focusedNodeIdx + 1 : 0
        nodeFocused.value = nodesVisible.value[nextIdx]

        break

      // Collapse
      case 'ArrowLeft':
        ev.preventDefault()

        if (nodeMeta && nodeFocused.value && !isNodeCollapsed(nodeFocused.value.id)) {
          toggleNodeCollapse({ node: nodeFocused.value, getStore: () => store })
        }

        break

      // Expand
      case 'ArrowRight':
        ev.preventDefault()

        if (nodeMeta && nodeFocused.value && isNodeCollapsed(nodeFocused.value.id)) {
          toggleNodeCollapse({ node: nodeFocused.value, getStore: () => store })
        }

        break

      // Select
      case 'Enter':
        // Without a focused node, Enter keeps its default (e.g. in the search input)
        if (nodeFocused.value) {
          ev.preventDefault()
          selectNode({ node: nodeFocused.value, ev, getStore: () => store })
        }

        break
    }

    // Scroll only when the newly focused row would leave the viewport
    if (scrollerEl.value && nodeFocused.value && nextIdx >= 0) {
      scrollerEl.value.scrollTo?.(nextIdx, { align: 'auto' })
    }
  }
}
