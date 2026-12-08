// Types
import type { ITreeNodeProps } from '../types/tree-node-props.type'

// Functions
import { isNodeSelected } from '../functions/is-node-selected'

// Store
import { useTreeStore } from '../stores/tree.store'
import { getParentsFromPath } from '../functions/get-parents-from-path'

export function useTreeNode<T extends IItem = IItem>(payload: ITreeNodeProps<T>) {
  const { node } = payload
  const store = useTreeStore()
  const {
    idKey,
    isSearched,
    isNodeCollapsed,
    searchConfig,
    nodeMetaById,
    selection,
    nodeFocused,
    nodeHovered,
    selectionConfig,
    childrenKey,
    nodeById,
    dndConfig,
    emits,
    nodePadding,
  } = store

  const nodeMeta = computed(() => {
    return nodeMetaById.value[node.id]
  })

  const isDndEnabled = computed(() => {
    return dndConfig.value?.enabled
  })

  const hasMultiSelect = computed(() => {
    return !!(selectionConfig.value?.enabled && selectionConfig.value?.multi)
  })

  const isSelected = computed(() => {
    return isNodeSelected({
      node,
      selection: selection.value,
      idKey: idKey.value,
      selectionConfig: selectionConfig.value,
    })
  })

  const isFocused = computed(() => {
    return nodeFocused.value?.id === node.id
  })

  const isHovered = computed(() => {
    return nodeHovered.value?.id === node.id
  })

  // While a search shows the matches under collapsed parents, only the rows collapsed during the search are collapsed
  const isCollapsed = computed(() => {
    return isNodeCollapsed(node.id)
  })

  const nodePath = computed(() => {
    if (!nodeMeta.value?.path) {
      return ''
    }

    const parents = getParentsFromPath({
      path: nodeMeta.value.path,
      nodeById: nodeById.value,
      childrenKey: childrenKey.value,
    })

    return parents.map(p => p.label).join(' > ')
  })

  const usesFlatSearchView = computed(() => {
    return isSearched.value && !searchConfig.value?.keepParents
  })

  const isCollapsible = computed(() => {
    const { isChildrenLoaded } = nodeMeta.value ?? {}

    return !isChildrenLoaded || !!get(payload.node.ref, childrenKey.value)?.length
  })

  // Styles
  const treeNodeStyle = computed(() => {
    return {
      '--level': nodeMeta.value?.level,
      '--treePadding': usesFlatSearchView.value ? '0' : nodePadding.value,
    }
  })

  // State as data and ARIA attributes, which the theme and selectors read
  const treeNodeAttrs = computed(() => {
    const level = nodeMeta.value?.level ?? 0
    const isSelectable = !!selectionConfig.value?.enabled

    return {
      'role': 'treeitem',
      'aria-level': level + 1,
      'aria-expanded': isCollapsible.value && !usesFlatSearchView.value ? String(!isCollapsed.value) : undefined,
      'aria-selected': isSelectable ? String(isSelected.value) : undefined,
      'data-level': level,
      'data-state': isCollapsible.value ? (isCollapsed.value ? 'closed' : 'open') : undefined,
      'data-searched': isSearched.value || undefined,
      'data-selectable': (isSelectable && !selectionConfig.value?.multi) || undefined,
      'data-multi': hasMultiSelect.value || undefined,
      'data-focused': isFocused.value || undefined,
      'data-hovered': isHovered.value || undefined,
    }
  })

  return {
    emits,
    isDndEnabled,
    isSearched,
    usesFlatSearchView,
    isCollapsed,
    isSelected,
    hasMultiSelect,
    nodeMeta,
    nodeHovered,
    treeNodeStyle,
    treeNodeAttrs,
    nodePath,
    getStore: () => store,
  }
}
