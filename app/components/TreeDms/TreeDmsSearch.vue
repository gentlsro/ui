<script setup lang="ts" vapor generic="T extends IItem = IItem">
// Types
import type { ITreeProps } from '../Tree/types/tree-props.type'

// Store
import { useTreeStore } from '../Tree/stores/tree.store'
import { useTreeDmsStore } from './stores/tree-dms.store'

type IProps = Pick<ITreeProps<T>, 'search' | 'searchConfig' | 'actionsConfig'>
  & { label?: string | (() => string) }

const props = defineProps<IProps>()
defineEmits<{
  (e: 'update:search', val: string): void
}>()

// Store
const { fileKey, folderKey, nodeEditing, isCurrentlyAddingItem, classes } = useTreeDmsStore()
const { insertNode, idKey, labelKey, childrenKey } = useTreeStore()

// Layout
const search = defineModel<string>('search')

const label = computed(() => {
  return typeof props.label === 'function' ? props.label() : props.label
})

async function handleCreateItem(type: string) {
  if (isCurrentlyAddingItem.value) {
    return
  }

  const addedNode = await insertNode({
    [idKey.value]: generateUUID().split('-')[0],
    [labelKey.value]: '',
    type,
    [childrenKey.value]: [],

    __isNew: true,
  })

  isCurrentlyAddingItem.value = true

  requestAnimationFrame(() => {
    nodeEditing.value = addedNode
  })
}
</script>

<template>
  <TreeSearch
    v-model:search="search"
    :search-config
    :actions-config
  >
    <template #actions>
      <div
        v-if="label || actionsConfig?.enabled"
        data-slot="header"
        class="tree-dms__header"
        :class="classes.header"
      >
        <slot name="label">
          <h6
            v-if="label"
            data-slot="label"
            :class="classes.label"
          >
            {{ label }}
          </h6>
        </slot>

        <TreeActions
          v-if="actionsConfig?.enabled"
          :actions-config
          :class="classes.actions"
        >
          <template #append>
            <!-- Add file -->
            <Btn
              v-bind="actionsConfig?.btnProps"
              size="xs"
              icon="i-hugeicons:file-add"
              class="add-file-btn"
              :aria-label="$t('misc.createFile')"
              :tooltip="{ label: $t('misc.createFile') }"
              @click="handleCreateItem(fileKey)"
            />

            <!-- Add folder -->
            <Btn
              v-bind="actionsConfig?.btnProps"
              size="xs"
              icon="i-hugeicons:folder-add"
              class="add-folder-btn"
              :aria-label="$t('misc.createFolder')"
              :tooltip="{ label: $t('misc.createFolder') }"
              @click="handleCreateItem(folderKey)"
            />
          </template>
        </TreeActions>
      </div>
    </template>
  </TreeSearch>
</template>
