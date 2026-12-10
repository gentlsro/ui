<script setup lang="ts" vapor>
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
      :key="column.field"
      :item="column"
      show-label
    />
  </div>
</template>
