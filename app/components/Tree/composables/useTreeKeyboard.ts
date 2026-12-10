import { createTypeahead, isTypeaheadKey } from '@ui-sdk/core'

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
    parentIdByNodeId,
    childrenKey,
    labelKey,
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

  // Tab is not handled: Tab and Shift+Tab move focus out of the tree natively. The keys follow the WAI-ARIA tree
  // pattern, with ArrowUp / ArrowDown wrapping past the ends; the search input keeps its caret and text keys
  const NAVIGATION_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'])
  const TREE_ONLY_KEYS = new Set(['Home', 'End', ' '])
  const typeahead = createTypeahead()

  onKeyStroke(true, ev => {
    if (NAVIGATION_KEYS.has(ev.key) || TREE_ONLY_KEYS.has(ev.key) || isTypeaheadKey(ev)) {
      handleKey(ev)
    }
  })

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

    // The search input keeps its caret keys, Home / End, Space and typed characters
    if (isActiveElementTreeSearch && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight' || !NAVIGATION_KEYS.has(ev.key))) {
      return
    }

    // A focused button or link outside the nodes (the header's actions) answers Enter and Space itself
    if ((ev.key === 'Enter' || ev.key === ' ') && activeElement.value?.closest('button, a[href]') && !activeElement.value.closest('.tree-node')) {
      return
    }

    const nodeMeta = nodeMetaById.value[nodeFocused.value?.id ?? '__empty__']
    const focusedNodeIdx = nodesVisible.value.findIndex(n => n.id === nodeFocused.value?.id)
    let nextIdx = focusedNodeIdx

    // A Space within a typed query is part of the query
    switch (ev.key === ' ' && typeahead.active() ? 'typeahead' : ev.key) {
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

      // Collapse an open node, else move to its parent
      case 'ArrowLeft': {
        ev.preventDefault()
        const node = nodeFocused.value

        if (!nodeMeta || !node) {
          break
        }

        if (isCollapsible(node) && !isNodeCollapsed(node.id)) {
          toggleNodeCollapse({ node, getStore: () => store })

          break
        }

        const parentId = parentIdByNodeId.value[node.id]
        const parentIdx = parentId === undefined ? -1 : nodesVisible.value.findIndex(n => n.id === parentId)

        if (parentIdx !== -1) {
          nextIdx = parentIdx
          nodeFocused.value = nodesVisible.value[parentIdx]
        }

        break
      }

      // Expand a closed node, else move to its first child
      case 'ArrowRight': {
        ev.preventDefault()
        const node = nodeFocused.value

        if (!nodeMeta || !node || !isCollapsible(node)) {
          break
        }

        if (isNodeCollapsed(node.id)) {
          toggleNodeCollapse({ node, getStore: () => store })

          break
        }

        const next = nodesVisible.value[focusedNodeIdx + 1]

        if (next && (nodeMetaById.value[next.id]?.level ?? 0) > nodeMeta.level) {
          nextIdx = focusedNodeIdx + 1
          nodeFocused.value = next
        }

        break
      }

      case 'Home':
        ev.preventDefault()
        nextIdx = 0
        nodeFocused.value = nodesVisible.value[0]

        break

      case 'End':
        ev.preventDefault()
        nextIdx = nodesVisible.value.length - 1
        nodeFocused.value = nodesVisible.value[nextIdx]

        break

      // Select, as Enter does (a multi-select tree toggles the node)
      case ' ':
        if (nodeFocused.value) {
          ev.preventDefault()
          selectNode({ node: nodeFocused.value, ev, getStore: () => store })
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

      // A typed character moves to the next node whose label starts with the typed text
      default: {
        const labels = nodesVisible.value.map(node => String(node.label ?? get(node.ref, labelKey.value) ?? ''))
        const matchIdx = typeahead(ev.key, labels, Math.max(focusedNodeIdx, 0))

        if (matchIdx !== -1) {
          ev.preventDefault()
          nextIdx = matchIdx
          nodeFocused.value = nodesVisible.value[matchIdx]
        }
      }
    }

    // Scroll only when the newly focused row would leave the viewport
    if (scrollerEl.value && nodeFocused.value && nextIdx >= 0) {
      scrollerEl.value.scrollTo?.(nextIdx, { align: 'auto' })
    }
  }

  function isCollapsible(node: NonNullable<typeof nodeFocused.value>) {
    const meta = nodeMetaById.value[node.id]

    return !!meta && (!meta.isChildrenLoaded || !!get(node.ref, childrenKey.value)?.length)
  }
}
