<script setup lang="ts" generic="T extends IItem = IItem">
// Store
import { usePivotStore } from './stores/pivot.store'

// Composables
import { usePivotRowResizing } from './composables/usePivotRowResizing'

// Functions
import { getPivotItemKey } from './functions/pivot-grouping'

import { PIVOT_MEASURE_ROW_FIELD } from './constants/pivot-measure-row.constant'

const {
  displayRowFields,
  showMeasureColumn,
  rowHeaderEl,
  classes,
  resolvedLeftPanelWidth,
  getRowLayoutWidth,
} = usePivotStore<T>()

const {
  activeSplitter,
  rowSplitters,
  measureRowWidths,
  handleSplitterPointerDown,
} = usePivotRowResizing<T>()

watch(
  () => displayRowFields.value.length,
  () => {
    nextTick(measureRowWidths)
  },
)

onMounted(() => {
  nextTick(measureRowWidths)
})
</script>

<template>
  <div
    ref="rowHeaderEl"
    data-slot="row-header"
    class="pivot-row-header"
    :class="classes.rowHeader"
    :style="{ width: resolvedLeftPanelWidth }"
  >
    <PivotRowHeaderCell
      v-for="row in displayRowFields"
      :key="getPivotItemKey(row)"
      :row
      :width="getRowLayoutWidth(row)"
      :is-measure-column="showMeasureColumn && row.field === PIVOT_MEASURE_ROW_FIELD"
    />

    <Teleport
      v-if="activeSplitter"
      to="body"
    >
      <span
        class="splitter splitter--active"
        :class="classes.splitterActive"
        aria-hidden="true"
        :style="{
          left: `${activeSplitter.left - 3}px`,
          top: `${activeSplitter.top}px`,
          height: `${activeSplitter.height}px`,
        }"
      />
    </Teleport>

    <template v-else>
      <div
        v-for="splitter in rowSplitters"
        :key="getPivotItemKey(splitter.row)"
        class="splitter"
        :class="classes.splitter"
        aria-hidden="true"
        :style="{ left: `${splitter.left - 3}px` }"
        @pointerdown.stop.prevent="handleSplitterPointerDown(splitter, $event)"
      />
    </template>
  </div>
</template>
