<script setup lang="ts" generic="T extends IItem = IItem">
// Types
import type { ITreeProps } from './types/tree-props.type'

// Store
import { useTreeStore } from './stores/tree.store'

type IProps = Pick<ITreeProps<T>, 'search' | 'searchConfig' | 'actionsConfig'>

defineProps<IProps>()

// Store
const { searchEl, classes } = useTreeStore()

// Layout
const search = defineModel<string>('search')

defineExpose({
  focus: () => searchEl.value?.focus(),
})
</script>

<template>
  <div
    data-slot="search"
    class="tree-search"
    :class="classes.search"
  >
    <SearchInput
      v-if="searchConfig?.enabled"
      ref="searchEl"
      v-model="search"
      autofocus
      data-tree-search
      :ui="{ base: 'min-w-0 flex-1' }"
      v-bind="searchConfig?.inputProps"
    >
      <template
        v-if="$slots.append"
        #append
      >
        <slot name="append" />
      </template>
    </SearchInput>

    <slot name="actions">
      <TreeActions
        v-if="actionsConfig?.enabled"
        :actions-config
        :class="{ 'ml-auto': !searchConfig?.enabled }"
      />
    </slot>
  </div>
</template>
