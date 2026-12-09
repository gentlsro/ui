<script setup lang="ts" vapor generic="T extends IItem = IItem">
// Composables
import { usePivotScrollSync } from './composables/usePivotScrollSync'

// Store
import { usePivotStore } from './stores/pivot.store'

// (the table's row height, so a pivot beside a table reads as the same component)
const PIVOT_ROW_HEIGHT = 36
// About 5 rows, as before the switch from `VirtualScrollerVertical` (its default overscan renders ~40 extra rows)
const PIVOT_OVERSCAN = { top: PIVOT_ROW_HEIGHT * 5, bottom: PIVOT_ROW_HEIGHT * 5 }

const {
  visibleData,
  visibleStickyIndices,
  visibleValueColumns,
  displayRowFieldsTotalWidthPx,
  resolvedLeftPanelWidth,
  classes,
  hoveredIdx,
  rowsVirtualScrollEl,
  valuesVirtualScrollEl,
  rowsWrapperEl,
  getRowContextLevels,
} = usePivotStore()

usePivotScrollSync()

function handleMouseEnter(index: number) {
  hoveredIdx.value = index
}

function handleMouseLeave() {
  hoveredIdx.value = undefined
}

const rowsWrapperStyle = computed(() => {
  return { width: resolvedLeftPanelWidth.value }
})

const rowsScrollerStyle = computed(() => {
  return { width: `${displayRowFieldsTotalWidthPx.value}px` }
})
</script>

<template>
  <div
    data-slot="content"
    class="pivot-content"
    :class="classes.content"
  >
    <!-- Row items -->
    <div
      ref="rowsWrapperEl"
      :class="classes.rowsWrapper"
      :style="rowsWrapperStyle"
    >
      <VirtualScroller
        ref="rowsVirtualScrollEl"
        class="pivot-content__rows grow"
        :class="classes.rowsScroller"
        :rows="visibleData"
        row-key="id"
        :row-height="PIVOT_ROW_HEIGHT"
        :overscan="PIVOT_OVERSCAN"
        :no-scroll-emit="true"
        :sticky-indices="visibleStickyIndices"
        :style="rowsScrollerStyle"
      >
        <template #default="{ row, index, isStuck }">
          <!-- A pinned row shows the group labels of the rows scrolling by underneath it -->
          <PivotRowContext
            v-if="isStuck"
            :row
          />

          <PivotRowItem
            v-else
            :row="row"
            :data-odd="!(index % 2) || undefined"
            :data-hovered="hoveredIdx === index || undefined"
            @mouseenter="handleMouseEnter(index)"
            @mouseleave="handleMouseLeave"
          />
        </template>
      </VirtualScroller>
    </div>

    <!-- Value items -->
    <!-- Columns are virtualized too: each row renders only the value cells in (or near) the viewport -->
    <VirtualScroller
      v-if="visibleValueColumns.length"
      ref="valuesVirtualScrollEl"
      class="pivot-content__values"
      :class="classes.valuesScroller"
      :rows="visibleData"
      row-key="id"
      :row-height="PIVOT_ROW_HEIGHT"
      :overscan="PIVOT_OVERSCAN"
      :no-scroll-emit="true"
      :sticky-indices="visibleStickyIndices"
      :columns="visibleValueColumns"
      virtualize-columns
      column-key="id"
    >
      <template #default="{ row, index, columns, isStuck }">
        <!-- The pinned row is label-only, so its value side stays blank -->
        <div
          v-if="isStuck"
          class="pivot-value-item pivot-value-context grow"
          :class="[classes.valueItem, !getRowContextLevels(row).length && 'invisible']"
          aria-hidden="true"
        />

        <PivotValueItem
          v-else
          :item="row.valueItem"
          :row
          :columns
          :data-odd="!(index % 2) || undefined"
          :data-hovered="hoveredIdx === index || undefined"
          @mouseenter="handleMouseEnter(index)"
          @mouseleave="handleMouseLeave"
        />
      </template>
    </VirtualScroller>
  </div>
</template>
