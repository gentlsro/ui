<script setup lang="ts" vapor>
// Store
import { useTableStore } from './stores/table.store'

const { hasRowDetail, isDetailMulti, isAnyLoadedRowExpanded, classes, expandAllRows, collapseAllRows } = useTableStore()

function handleClick() {
  if (isAnyLoadedRowExpanded.value) {
    collapseAllRows()
  } else {
    expandAllRows()
  }
}
</script>

<template>
  <button
    v-if="hasRowDetail && isDetailMulti"
    type="button"
    data-slot="detail-toggle-header"
    :class="classes.detailToggleHeader"
    :aria-label="isAnyLoadedRowExpanded ? $t('table.collapseAllRows') : $t('table.expandAllRows')"
    @click.stop="handleClick"
  >
    <span
      class="icon size-3.5"
      :class="isAnyLoadedRowExpanded ? 'i-lucide:chevrons-down-up' : 'i-lucide:chevrons-up-down'"
      aria-hidden="true"
    />
  </button>
</template>
