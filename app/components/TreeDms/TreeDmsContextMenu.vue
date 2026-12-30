<script setup lang="ts">
import type { AllowedComponentProps } from 'vue'
import type { IBtnProps } from '../Button/types/btn-props.type'
import type { ITreeNode } from '../Tree/types/tree-node.type'

// Store
import { useTreeDmsStore } from './stores/tree-dms.store'
import { useTreeStore } from '../Tree/stores/tree.store'
import { getDirectParent } from '../Tree/functions/get-direct-parent'
import { isNodeSelected } from '../Tree/functions/is-node-selected'

type IBtnContextMenuOption = IBtnProps
  & AllowedComponentProps
  & { id: string, onClick?: () => void }

// Store
const {
  selection,
  nodeById,
  nodeMetaById,
  idKey,
  labelKey,
  childrenKey,
  selectionConfig,
  insertNode,
  removeNode,
  expandNode,
} = useTreeStore()

const {
  isContextMenuOpen,
  nodeContextMenu,
  nodeEditing,
  fileKey,
  folderKey,
  modifiers,
  isCurrentlyAddingItem,
  contextMenuConfig,
  classes,
  reportError,
} = useTreeDmsStore()

// Layout
const menuEl = useTemplateRef('menuEl')
const isDelete = ref(false)
const deleteQuestion = ref<string>()

async function createItem(type: string, parent?: ITreeNode) {
  if (isCurrentlyAddingItem.value) {
    return
  }

  if (parent) {
    expandNode(parent)
  }

  const addedNode = await insertNode(
    {
      [idKey.value]: generateUUID(),
      [labelKey.value]: '',
      type,
      [childrenKey.value]: [],
      ...contextMenuConfig.value?.newItem?.({ type, parent: parent?.ref }),
      __isNew: true,
    },
    { parent },
  )

  isCurrentlyAddingItem.value = true

  requestAnimationFrame(() => {
    nodeEditing.value = addedNode
  })
  $hide()
}

const activeContextNode = computed(() => {
  const node = nodeContextMenu.value

  return node ? (nodeById.value[node.id] ?? node) : undefined
})

const menuItems = computed<Array<IBtnContextMenuOption>>(() => {
  const baseProps: IBtnProps = { size: 'sm', noUppercase: true, align: 'left' }
  const item = activeContextNode.value?.ref

  const newFileOption: IBtnContextMenuOption = {
    ...baseProps,
    id: 'new-file',
    icon: 'i-lucide:file-plus',
    label: $t('misc.createFile'),
    onClick: () => createItem(fileKey.value, activeContextNode.value),
    style: 'order: 10;',
  }

  const newFolderOption: IBtnContextMenuOption = {
    ...baseProps,
    id: 'new-folder',
    icon: 'i-lucide:folder-plus',
    label: $t('misc.createFolder'),
    onClick: () => createItem(folderKey.value, activeContextNode.value),
    style: 'order: 20;',
  }

  const renameOption = (order: number): IBtnContextMenuOption => ({
    ...baseProps,
    id: 'rename',
    icon: 'i-lucide:text-cursor-input',
    label: $t('general.rename'),
    onClick: () => {
      nodeEditing.value = activeContextNode.value
      $hide()
    },
    style: `order: ${order};`,
  })

  const deleteOption = (order: number): IBtnContextMenuOption => ({
    ...baseProps,
    id: 'delete',
    label: $t('general.delete'),
    preset: 'TRASH',
    class: 'text-danger-ink',
    onClick: () => {
      if (contextMenuConfig.value?.deleteConfirmation === 'on-request') {
        handleDelete()
      } else {
        isDelete.value = true
      }
    },
    style: `order: ${order};`,
  })

  let options: Array<IBtnContextMenuOption>

  switch (item?.type) {
    case fileKey.value:
      options = [
        ...(contextMenuConfig.value?.extendOptions?.({ item }) ?? []),
        renameOption(10),
        deleteOption(20),
      ]
      break

    case folderKey.value:
      options = [
        ...(contextMenuConfig.value?.extendOptions?.({ item }) ?? []),
        newFileOption,
        newFolderOption,
        renameOption(30),
        deleteOption(40),
      ]
      break

    default:
      options = [
        ...(contextMenuConfig.value?.extendOptions?.({}) ?? []),
        newFileOption,
        newFolderOption,
      ]
  }

  return contextMenuConfig.value?.getOptions?.({ item, options }) ?? options
})

whenever(nodeContextMenu, () => {
  if (menuEl.value) {
    menuEl.value.recomputePosition()
  }
})

// Each time the menu hides or shows another node, its question goes, and an answer for an earlier showing is ignored
let showing = 0

function handleHide() {
  showing++
  isDelete.value = false
  deleteQuestion.value = undefined
}

watch(nodeContextMenu, handleHide)

async function handleDelete(confirmed?: boolean) {
  // Another right-click can change the menu's node while the delete is pending
  const node = activeContextNode.value
  const asked = showing

  if (!node) {
    return
  }

  if (modifiers.value?.onItemDelete) {
    try {
      const parent = getDirectParent({
        node,
        nodeById: nodeById.value,
        nodeMetaById: nodeMetaById.value,
        childrenKey: childrenKey.value,
      })?.ref
      const answer = await modifiers.value.onItemDelete({ item: node.ref, parent, ...(confirmed && { confirmed }) })

      // The host asks first (`deleteConfirmation: 'on-request'`)
      if (answer?.confirm) {
        if (asked === showing) {
          deleteQuestion.value = answer.confirm
          isDelete.value = true
        }

        return
      }
    } catch (error) {
      reportError({ action: 'delete', item: node.ref, error })

      return
    }
  }

  const isSelected = isNodeSelected({
    node,
    selection: selection.value,
    idKey: idKey.value,
    selectionConfig: selectionConfig.value,
  })

  removeNode(node)

  if (isSelected) {
    if (Array.isArray(selection.value)) {
      const isDeletedEntry = (entry: unknown) => entry === node.ref
        || (typeof entry === 'object' && !isNil(entry) ? get(entry, idKey.value) : entry) === node.id

      selection.value = selection.value
        .filter(entry => !isDeletedEntry(entry)) as typeof selection.value
    } else {
      selection.value = undefined
    }
  }

  // Leave the menu of a node opened in the meantime as it is
  if (nodeContextMenu.value?.id !== node.id) {
    return
  }

  isDelete.value = false
  nodeContextMenu.value = undefined
  $hide()
}
</script>

<template>
  <Menu
    ref="menuEl"
    v-model="isContextMenuOpen"
    manual
    placement="right-start"
    no-transition
    :offset="0"
    :virtual-config="{ enabled: true }"
    @hide="handleHide"
  >
    <!-- To delete -->
    <div
      v-if="isDelete"
      data-slot="confirm"
      :class="classes.confirm"
    >
      <Btn
        preset="BACK"
        :aria-label="$t('general.back')"
        size="sm"
        class="absolute! top-0 left-0"
        data-cy="tree-dms-delete-back"
        @click="handleHide"
      />

      <div class="flex items-center justify-center">
        <div
          aria-hidden="true"
          :class="classes.confirmIcon"
        />
      </div>

      <span
        :class="classes.confirmText"
        data-cy="tree-dms-delete-question"
      >
        {{ deleteQuestion ?? $t('general.deleteItemConfirmation') }}
      </span>

      <Btn
        :label="$t('general.delete')"
        class="bg-danger text-white"
        size="sm"
        data-cy="tree-dms-delete-confirm"
        @click="handleDelete(contextMenuConfig?.deleteConfirmation === 'on-request')"
      />
    </div>
    <!-- Selected -->
    <template v-else>
      <slot
        name="context-menu-item"
        :node="activeContextNode?.ref"
      />

      <Btn
        v-for="item in menuItems"
        v-bind="item"
        :key="item.id"
      />
    </template>
  </Menu>
</template>
