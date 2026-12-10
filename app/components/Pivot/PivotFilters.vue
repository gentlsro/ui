<script setup lang="ts" vapor>
// Store
import { usePivotStore } from './stores/pivot.store'

const { filters, classes } = usePivotStore()

const customFilters = computed(() => {
  return filters.value.filter(filter => !filter.usage.row && !filter.usage.column)
})
</script>

<template>
  <div
    v-if="customFilters.length"
    data-slot="filters"
    class="pivot-filters"
    :class="classes.filters"
  >
    <PivotFilterBtn
      v-for="filter in customFilters"
      :key="filter.field"
      :item="filter"
      show-label
    />
  </div>
</template>
