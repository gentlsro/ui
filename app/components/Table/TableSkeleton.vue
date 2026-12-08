<script setup lang="ts" vapor>
// Store
import { useTableStore } from './stores/table.store'

// Placeholder rows shown on the first load, one bar per visible column, so the
// table keeps its shape (header, columns, row height) until the data arrives
const { visibleColumns, paginationConfig, getColumnWidth, classes } = useTableStore()

const rowsCount = computed(() => Math.min(paginationConfig.value?.pageSize || 10, 12))

// Varied bar widths read as content rather than a striped pattern
const BAR_WIDTHS = [72, 54, 86, 63, 78, 58, 90, 67, 81, 49]
</script>

<template>
  <div
    data-slot="skeleton"
    class="table-skeleton"
    :class="classes.skeleton"
    data-cy="table-skeleton"
  >
    <div
      v-for="rowIdx in rowsCount"
      :key="rowIdx"
      data-slot="skeleton-row"
      class="tr"
      :class="classes.skeletonRow"
      data-view="row"
    >
      <div
        v-for="(column, colIdx) in visibleColumns"
        :key="column.field"
        class="td"
        :class="classes.cell"
        :style="{ '--colWidth': getColumnWidth(column) }"
      >
        <Skeleton
          v-if="!column.isHelperCol"
          :class="classes.skeletonBar"
          :style="{ width: `${BAR_WIDTHS[(rowIdx + colIdx * 3) % BAR_WIDTHS.length]}%` }"
        />
      </div>
    </div>
  </div>
</template>
