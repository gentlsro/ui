<script setup lang="ts" generic="T extends IItem = IItem">
// Types
import type { ITreeProps } from './types/tree-props.type'

// Functions
import { treeCollapseAll } from './functions/tree-collapse-all'
import { treeExpandAll } from './functions/tree-expand-all'

// Store
import { useTreeStore } from './stores/tree.store'

type IProps = Pick<ITreeProps<T>, 'actionsConfig'> & { hideToggles?: boolean }

defineProps<IProps>()

// Store
const store = useTreeStore()
const { classes } = store
</script>

<template>
  <div
    data-slot="actions"
    class="tree__actions"
    :class="classes.actions"
  >
    <slot name="prepend" />

    <!-- Collapse all -->
    <Btn
      v-if="!hideToggles"
      icon="i-lucide:list-chevrons-down-up size-3.75!"
      size="xs"
      class="text-subtle hover:text-ink"
      :aria-label="$t('general.collapseAll')"
      :tooltip="{ label: $t('general.collapseAll') }"
      v-bind="actionsConfig?.btnProps"
      @click="treeCollapseAll({ getStore: () => store })"
    />

    <!-- Expand all -->
    <Btn
      v-if="!hideToggles"
      icon="i-lucide:list-chevrons-up-down size-3.75!"
      size="xs"
      class="text-subtle hover:text-ink"
      :aria-label="$t('general.expandAll')"
      :tooltip="{ label: $t('general.expandAll') }"
      v-bind="actionsConfig?.btnProps"
      @click="treeExpandAll({ getStore: () => store })"
    />

    <slot name="append" />
  </div>
</template>
