<script setup lang="ts" generic="T extends IItem = IItem">
import { useRafTask } from '#layers/utilities/app/composables/useRafTask'

// Types
import type { ITreeDmsProps } from './types/tree-dms-props.type'
import type { ITreeNode } from '../Tree/types/tree-node.type'
import type { ITreeNodeMeta } from '../Tree/types/tree-node-meta.type'

// Functions
import { handleItemDrop } from './functions/handle-item-drop'
import { getDirectParent } from '../Tree/functions/get-direct-parent'

// Store
import { useTreeStore } from '../Tree/stores/tree.store'
import { useTreeDmsStore } from './stores/tree-dms.store'

type IProps = Pick<ITreeDmsProps<T>, 'modelValue' | 'fileKey' | 'folderKey' | 'treeProps' | 'dropZoneConfig'>

const props = defineProps<IProps>()
let disposed = false
onScopeDispose(() => disposed = true)

// Store
const {
  treeEl,
  idKey,
  nodeById,
  nodeMetaById,
  dragMeta,
  dndConfig,
  expandNode,
  isNodeCollapsed,
} = useTreeStore<T>()
const { reportError } = useTreeDmsStore()

// Utils
const isEnabled = () => props.dropZoneConfig?.enabled ?? true

const childrenKeyVal = props.treeProps?.childrenKey ?? 'children'

function handleStructureItemCreated(payload: {
  item: T
  parentItem?: T | null
}) {
  if (disposed) {
    return
  }
  const { item, parentItem } = payload

  const parent = parentItem && parentItem.type === props.folderKey
    ? (nodeById.value?.[get(parentItem, idKey.value)]?.ref as T | undefined) ?? parentItem
    : undefined

  if (parent) {
    // @ts-expect-error
    parent[childrenKeyVal] = [...(parent[childrenKeyVal] ?? []), item]

    model.value = [...model.value ?? []]
  } else {
    model.value = [...(model.value ?? []), item]
  }
}

// Layout
const model = defineModel<T[]>()

// ---- External drop → same dragMeta state as internal DnD ----

function resolveNodeAtPoint(x: number, y: number) {
  const elements = document.elementsFromPoint(x, y)

  // Find the .content-row that VirtualScroller renders
  const contentRow = elements.find(el => el.classList.contains('content-row')) as HTMLElement | undefined

  if (!contentRow) {
    return null
  }

  // The tree node is the first child of .content-row
  const treeNodeEl = contentRow.children[0] as HTMLElement | undefined

  if (!treeNodeEl) {
    return null
  }

  const rawId = treeNodeEl.getAttribute('data-id')

  if (!rawId) {
    return null
  }

  const nodeIdNum = Number(rawId)
  const node = (nodeById.value?.[rawId] ?? nodeById.value?.[nodeIdNum]) as ITreeNode<T> | undefined

  if (!node) {
    return null
  }

  return { node, contentRow, treeNodeEl }
}

function clearExternalDragMeta() {
  dragFrame.cancel()
  dragMeta.value = {}
  clearHoverExpandTimer()
}

// Hover-to-expand collapsed folders (same as internal DnD)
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

function resolveParentNode(targetNode: ITreeNode<T>): ITreeNode<T> | undefined | null {
  if (dndConfig.value?.getParentNode) {
    return dndConfig.value.getParentNode({
      childrenKey: childrenKeyVal,
      dragMeta: dragMeta.value as ITreeDragMeta<T>,
      draggedNode: undefined as unknown as ITreeNode<T>,
      targetNode,
      nodeById: nodeById.value,
      nodeMetaById: nodeMetaById.value,
    })
  }

  if (targetNode.ref.type === props.folderKey) {
    return targetNode
  }

  // File node — resolve parent folder
  const parent = getDirectParent({
    node: targetNode,
    nodeById: nodeById.value,
    nodeMetaById: nodeMetaById.value,
    childrenKey: childrenKeyVal,
  })

  return parent?.ref.type === props.folderKey ? parent : null
}

const dragFrame = useRafTask(updateExternalDragTarget)

function handleExternalDragOver(e: DragEvent) {
  e.preventDefault()
  dragFrame.schedule({ clientX: e.clientX, clientY: e.clientY })
}

function updateExternalDragTarget(e: { clientX: number, clientY: number }) {
  if (!dndConfig.value?.enabled) {
    return
  }

  const resolved = resolveNodeAtPoint(e.clientX, e.clientY)

  if (!resolved) {
    dragMeta.value = { dropAllowed: true }

    return
  }

  const { node, contentRow } = resolved

  // Check if drop is allowed (pass undefined for draggedNode since this is external)
  const isDropAllowed = dndConfig.value?.canBeDropped?.({
    draggedNode: undefined as unknown as ITreeNode<T>,
    targetNode: node,
    nodeById: nodeById.value,
    nodeMetaById: nodeMetaById.value,
  }) ?? true

  if (!isDropAllowed) {
    clearHoverExpandTimer()
    dragMeta.value = { dropAllowed: false }

    return
  }

  const targetNodeMeta: ITreeNodeMeta | undefined = nodeMetaById.value[node.id]

  // Resolve parent folder — same logic for both place and parent modes
  const parentNode = resolveParentNode(node)

  // Hover-to-expand collapsed folders
  const nodeToExpand = parentNode ?? (node.ref.type === props.folderKey ? node : null)

  if (nodeToExpand && isNodeCollapsed(nodeToExpand.id)) {
    startHoverExpandTimer(nodeToExpand)
  } else {
    clearHoverExpandTimer()
  }

  // Placement mode (above/below indicator)
  if (dndConfig.value?.dropMode === 'place') {
    const rect = contentRow.getBoundingClientRect()
    const computedStyle = getComputedStyle(contentRow)
    const rowHeight = +computedStyle.getPropertyValue('--rowHeight')
    const translateY = +computedStyle.getPropertyValue('--translateY')
    const isAbove = e.clientY <= (rect.top + rect.height / 2)

    dragMeta.value = {
      target: node,
      targetEl: contentRow,
      targetParent: parentNode ?? { id: '__ROOT__' },
      placement: isAbove ? 'above' : 'below',
      dropAllowed: true,
      dropIndicatorCSS: {
        '--translateY': isAbove ? translateY : `${translateY + rowHeight}`,
        '--left': `${((targetNodeMeta?.level ?? 0) + 1) * 12}px`,
      },
    }

    return
  }

  // Parent mode (default) — highlight the parent
  dragMeta.value = {
    targetParent: parentNode ?? { id: '__ROOT__' },
    dropAllowed: true,
  }
}

function handleExternalDragLeave(e: DragEvent) {
  const treeElDom = treeEl.value

  if (!treeElDom || !e.relatedTarget || !treeElDom.contains(e.relatedTarget as Node)) {
    clearExternalDragMeta()
  }
}

// VueUse follows the native root ref and removes listeners when this owner disappears.
onScopeDispose(clearExternalDragMeta)

const { isOverDropZone: _isOverDropZone } = useDropZone(
  treeEl,
  {
    multiple: true,
    checkValidity: isEnabled,
    // The browser would open a file dropped on a disabled zone
    preventDefaultForUnhandled: true,
    onOver: (_, event) => handleExternalDragOver(event),
    onLeave: (_, event) => handleExternalDragLeave(event),
    onDrop: async (_, e) => {
      // (Safari reports rejected drops as well)
      if (!isEnabled()) {
        return
      }

      dragFrame.cancel()
      // Resolve from the release coordinates before clearing feedback or starting async file reads.
      updateExternalDragTarget(e)
      const allowed = dragMeta.value.dropAllowed
      // Resolve parent from dragMeta (same as internal DnD)
      const targetParent = dragMeta.value.targetParent
      const treeParent: T | null | undefined = targetParent && 'ref' in targetParent
        ? targetParent.ref as T
        : null
      clearExternalDragMeta()

      if (allowed === false) {
        return
      }

      const items = (e.dataTransfer?.items ?? []) as DataTransferItemList

      const fnc = props.dropZoneConfig?.fnc ?? handleItemDrop
      // By the dropped directory itself: folders in different places can share a name
      const createdByDirectory = new Map<ProcessedItem, T>()

      async function createItem(item: ProcessedItem, parentItem?: ProcessedItem, file?: File) {
        const isFile = 'type' in item

        // A folder that was not created takes everything in it with it
        if (disposed || (isFile && !file) || (parentItem && !createdByDirectory.has(parentItem))) {
          return
        }

        const parent = parentItem ? createdByDirectory.get(parentItem) : treeParent

        try {
          const res = await fnc({
            item,
            ...(isFile && { file }),
            parent,
            fileKey: props.fileKey,
            folderKey: props.folderKey,
          }) as T

          if (!isFile) {
            createdByDirectory.set(item, res)
          }

          handleStructureItemCreated({ item: res, parentItem: parent })
        } catch (error) {
          reportError({ action: 'drop', item, error })
        }
      }

      try {
        await processDroppedItems(items, createItem)
      } catch (error) {
        reportError({ action: 'drop', error })
      }
    },
  },
)
</script>

<template>
  <div />
</template>
