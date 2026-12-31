<script setup lang="ts">
// Functions
import { getPivotItemKey } from './functions/pivot-grouping'

// Store
import { usePivotStore } from './stores/pivot.store'

const { columns, classes } = usePivotStore()
</script>

<template>
  <div
    v-if="columns.length"
    data-slot="column-filters"
    class="pivot-column-filters"
    :class="classes.columnFilters"
  >
    <PivotFilterBtn
      v-for="column in columns"
      :key="getPivotItemKey(column)"
      :item="column"
      show-label
    />
  </div>
</template>
