<script setup lang="ts" generic="T extends IItem = IItem">
// Types
import type { ITreeProps } from '../Tree/types/tree-props.type'

// Store
import { useTreeStore } from '../Tree/stores/tree.store'
import { useTreeDmsStore } from './stores/tree-dms.store'

type IProps = Pick<ITreeProps<T>, 'search' | 'searchConfig' | 'actionsConfig'>
  & { label?: string | (() => string), togglesInSearch?: boolean }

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
  <div
    v-if="label || $slots.label || actionsConfig?.enabled"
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
      :hide-toggles="togglesInSearch"
      :class="classes.actions"
    >
      <template #append>
        <!-- Add file -->
        <Btn
          size="xs"
          icon="i-lucide:file-plus size-3.75!"
          class="add-file-btn text-subtle hover:text-ink"
          :aria-label="$t('misc.createFile')"
          :tooltip="{ label: $t('misc.createFile') }"
          v-bind="actionsConfig?.btnProps"
          @click="handleCreateItem(fileKey)"
        />

        <!-- Add folder -->
        <Btn
          size="xs"
          icon="i-lucide:folder-plus size-3.75!"
          class="add-folder-btn text-subtle hover:text-ink"
          :aria-label="$t('misc.createFolder')"
          :tooltip="{ label: $t('misc.createFolder') }"
          v-bind="actionsConfig?.btnProps"
          @click="handleCreateItem(folderKey)"
        />

        <slot name="actions" />
      </template>
    </TreeActions>
  </div>

  <TreeSearch
    v-if="searchConfig?.enabled"
    v-model:search="search"
    :search-config
    :actions-config="{ enabled: false }"
  >
    <template
      v-if="togglesInSearch && actionsConfig?.enabled"
      #append
    >
      <TreeActions :actions-config />
    </template>
  </TreeSearch>
</template>
