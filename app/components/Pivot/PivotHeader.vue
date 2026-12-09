<script setup lang="ts" vapor>
// Store
import { usePivotStore } from './stores/pivot.store'

const { rows, visibleValueColumns, classes } = usePivotStore()
</script>

<template>
  <div
    v-if="rows.length"
    data-slot="header"
    class="pivot-header"
    :class="classes.header"
  >
    <PivotRowHeader />
    <PivotValueHeader v-if="visibleValueColumns.length" />
  </div>
</template>
