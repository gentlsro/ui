<script setup lang="ts">
// Types
import type { TableFeature } from './types/table-feature.type'

// Functions
import { queryBuilderInitializeItems } from '../QueryBuilder/functions/query-builder-initialize-items'

// Store
import { useTableStore } from './stores/table.store'

type IProps = {
  featuresEnabledByName: Record<TableFeature, boolean>
}

// The class and data attributes belong to the trigger (a Menu would put them on its panel)
defineOptions({ inheritAttrs: false })

defineProps<IProps>()

// Store
const uiStore = useUIStore()
const { queryBuilder, internalColumns, state } = useTableStore()

function handleClearFilters(filterType: 'queryBuilder' | 'columns' | 'all' = 'all') {
  if (filterType === 'queryBuilder') {
    queryBuilder.value = queryBuilderInitializeItems()
    state.value.queryBuilder = queryBuilder.value
  } else if (filterType === 'columns') {
    internalColumns.value.forEach(col => col.clearFilters())

    // Trigger the reactivity on columns
    internalColumns.value = [...internalColumns.value]
  } else if (filterType === 'all') {
    queryBuilder.value = queryBuilderInitializeItems()
    state.value.queryBuilder = queryBuilder.value
    internalColumns.value.forEach(col => col.clearFilters())

    // Trigger the reactivity on columns
    internalColumns.value = [...internalColumns.value]
  }

  $hide()
}

const hasAnyFilters = computed(() => {
  const hasQueryBuilderFilters = queryBuilder.value.length > 1
    || queryBuilder.value.some(item => !('children' in item) || (item.children?.length ?? 0) > 0)

  return hasQueryBuilderFilters || internalColumns.value.some(col => col.filters.length > 0)
})

// Keyboard shortcuts
onKeyStroke(['d', 'D'], (ev: KeyboardEvent) => {
  const isCtrlKey = ev.ctrlKey || ev.metaKey
  const isFocusedInInput = uiStore.isActiveElementInput()

  if (isFocusedInInput || !isCtrlKey) {
    return
  }

  ev.preventDefault()
  handleClearFilters('all')
})
</script>

<template>
  <LazyMenu
    v-if="hasAnyFilters"
    placement="left"
    :no-arrow="false"
  >
    <template #trigger="{ props }">
      <Btn
        size="sm"
        :label="$t('table.removeQueryBuilderFilters')"
        label-breakpoint="2xl"
        icon="i-lucide:x"
        no-uppercase
        no-dim
        class="remove-filters shrink-0 rounded-lg px-2! font-medium text-subtle hover:bg-danger/8 hover:text-danger-ink aria-expanded:bg-danger/8 aria-expanded:text-danger-ink"
        data-cy="remove-filters"
        v-bind="{ ...$attrs, ...props }"
      />
    </template>

    <!-- Remove query builder filters -->
    <Btn
      v-if="featuresEnabledByName.queryBuilder || featuresEnabledByName.queryBuilderDialog"
      :label="$t('table.removeQueryBuilderFilter')"
      size="sm"
      no-uppercase
      data-cy="remove-advanced-filter"
      @click="handleClearFilters('queryBuilder')"
    />

    <!-- Remove columns filters -->
    <Btn
      :label="$t('table.removeColumnsFilter')"
      size="sm"
      no-uppercase
      data-cy="remove-columns-filter"
      @click="handleClearFilters('columns')"
    />

    <Separator />

    <!-- Remove all filters -->
    <Btn
      :label="$t('table.removeAllFilters')"
      size="sm"
      no-uppercase
      class="text-danger-ink"
      data-cy="remove-all-filters"
      @click="handleClearFilters('all')"
    >
      <KeyboardShortcut
        char="D"
        with-ctrl
        class="absolute! -top-1 right-1"
      />
    </Btn>
  </LazyMenu>
</template>
