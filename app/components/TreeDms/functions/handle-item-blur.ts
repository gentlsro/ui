// Types
import type { ITreeNode } from '../../Tree/types/tree-node.type'

// Functions
import { getDirectParent } from '../../Tree/functions/get-direct-parent'
import { isNodeSelected } from '../../Tree/functions/is-node-selected'

// Store
import type { useTreeDmsStore } from '../stores/tree-dms.store'
import type { useTreeStore } from '../../Tree/stores/tree.store'

export async function handleItemBlur<T extends IItem>(payload: {
  inputEl?: HTMLElement | null
  node: Ref<ITreeNode<T>>
  select: () => void
  getTreeStore: () => ReturnType<typeof useTreeStore>
  getTreeDmsStore: () => ReturnType<typeof useTreeDmsStore>
}) {
  const { inputEl, node, select, getTreeStore, getTreeDmsStore } = payload
  const { isLoadingByNodeId, modifiers, nodeEditing, isCurrentlyAddingItem, isActive, reportError } = getTreeDmsStore()
  const editedNode = node.value

  const treeStore = getTreeStore()
  const {
    selection,
    removeNode,
    insertNode,
    nodeById,
    nodesFlattened,
    nodeMetaById,
    labelKey,
    childrenKey,
    selectionConfig,
    idKey,
  } = treeStore

  if (!isActive() || !inputEl || isLoadingByNodeId.value[node.value.id] || nodeEditing.value?.id !== node.value.id) {
    isCurrentlyAddingItem.value = false

    return
  }

  const { onItemCreate, onItemRename } = modifiers.value ?? {}
  const isNew = node.value.ref.__isNew

  // Leaving a new item before naming it drops it, as Escape does
  if (isNew && !inputEl.textContent?.trim()) {
    removeNode(node.value)
    nodeEditing.value = undefined
    isCurrentlyAddingItem.value = false

    return
  }

  const onAfter = isNew ? onItemCreate : onItemRename

  // If we don't use any modifiers, we can just update the node label
  if (!onAfter) {
    delete node.value.ref.__isNew

    // @ts-expect-error Bad type but fuck off
    node.value.ref[labelKey.value] = inputEl?.textContent ?? ''
    nodeEditing.value = undefined
    isCurrentlyAddingItem.value = false

    return
  }

  let shouldProceed = true
  let item = {
    ...node.value.ref,
    [labelKey.value]: inputEl.textContent ?? '',
  } as IItem

  // After create
  if (onAfter) {
    isLoadingByNodeId.value[node.value.id] = true

    try {
      item = await onAfter({
        item,
        parent: getDirectParent({
          node: node.value,
          nodeById: nodeById.value,
          nodeMetaById: nodeMetaById.value,
          childrenKey: childrenKey.value,
        })?.ref,
      })
    } catch (error) {
      shouldProceed = false
      reportError({ action: isNew ? 'create' : 'rename', item, error })
    } finally {
      isLoadingByNodeId.value[node.value.id] = false
    }
  }

  // (by id: a tree refreshed during the save holds a new object for the same item)
  if (!isActive() || node.value.id !== editedNode.id || nodeEditing.value?.id !== editedNode.id) {
    return
  }

  if (!shouldProceed) {
    select()

    return
  }

  if ('__isNew' in item) {
    delete item.__isNew
  }
  isCurrentlyAddingItem.value = false

  const parent = getDirectParent({
    node: node.value,
    nodeById: nodeById.value,
    nodeMetaById: nodeMetaById.value,
    childrenKey: childrenKey.value,
  })

  // We need to replace the current node with the one we got from the modifier,
  // keeping its position among its siblings
  const position = nodesFlattened.value.findIndex(n => n.id === node.value.id)
  const newNodes = removeNode(node.value, { commit: false })
  const addedNode = await insertNode(item, {
    parent,
    nodes: newNodes,
    position: position === -1 ? undefined : position,
  })
  if (!isActive()) {
    return
  }

  // The selection still holds the replaced node: swap in the new one directly,
  // a deselect/select toggle does nothing for a single non-clearable selection
  const wasSelected = isNodeSelected({
    node: editedNode,
    selection: selection.value,
    idKey: idKey.value,
    selectionConfig: selectionConfig.value,
  })

  if (wasSelected) {
    const nextValue = selectionConfig.value?.emitKey ? addedNode.id : addedNode.ref
    const isEditedEntry = (entry: unknown) => entry === editedNode.ref
      || (typeof entry === 'object' && !isNil(entry) ? get(entry, idKey.value) : entry) === editedNode.id

    if (Array.isArray(selection.value)) {
      selection.value = selection.value
        .map(entry => isEditedEntry(entry) ? nextValue : entry) as typeof selection.value
    } else if (isEditedEntry(selection.value)) {
      selection.value = nextValue as typeof selection.value
    }
  }

  nodeEditing.value = undefined
}
