<script setup lang="ts">
// Types
import type { ITableProps } from './types/table-props.type'
import type { ITableSplitter } from './types/table-splitter.type'

// Store
import { useTableStore } from './stores/table.store'
import { useTableColumnResizing } from './composables/useTableColumnResizing'

type IProps = Pick<ITableProps, 'freeze'> & { hasRowActions?: boolean }

defineProps<IProps>()

// Store
const {
  headerEl,
  headerX,
  isContentVerticallyScrollable,
  visibleColumns,
  isCardView,
  hasTableRoles,
  frozenOffsets,
  getColumnWidth,
  classes,
} = useTableStore()

// Utils
const { scrollbarWidth } = useOverflow()
const { activeSplitter, columnSplitters, handleSplitterPointerDown } = useTableColumnResizing()

const contentClass = 'relative'

// The left scroll arrow starts after the frozen columns instead of covering them
const headerStyle = computed(() => {
  const frozen = visibleColumns.value.filter(col => col.field in frozenOffsets.value)

  return frozen.length
    ? { '--table-frozen-width': `calc(${frozen.map(col => getColumnWidth(col)).join(' + ')})` }
    : undefined
})

function getSplitterLeft(splitter: ITableSplitter) {
  const { column } = splitter

  // We move the splitter by the scrollX value when the column is frozen
  const offsetX = column.field in frozenOffsets.value ? headerX.value : 0

  // The 1px center stripe must sit inside the column's right edge, like its border.
  return `${splitter.left + offsetX - 4}px`
}
</script>

<template>
  <HorizontalScroller
    ref="headerEl"
    v-model:scroll-position="headerX"
    data-slot="header"
    class="table-header"
    :class="classes.header"
    :style="headerStyle"
    :ui="{ contentClass: ({ defaults }) => `${defaults.all} ${contentClass}` }"
  >
    <div
      data-slot="header-row"
      :class="[classes.headerRow, isCardView && 'ml-1 w-0 flex-wrap gap-1']"
      :role="hasTableRoles ? 'row' : undefined"
      :aria-rowindex="hasTableRoles ? 1 : undefined"
    >
      <!-- Column cells -->
      <slot
        v-for="(col, idx) in visibleColumns"
        :key="col.field"
        :column="col"
      >
        <TableHeaderCell
          :column="col"
          :last="idx === visibleColumns.length - 1 && (isCardView || !hasRowActions)"
          :class="{ 'rounded-custom border': isCardView }"
        />
      </slot>

      <template v-if="!isCardView">
        <!-- Match the body's action area so both scrollers have the same range. -->
        <div
          v-if="hasRowActions"
          data-slot="row-actions-header"
          class="row-actions-header"
          :class="classes.rowActionsHeader"
          :data-frozen="freeze?.rowActions || undefined"
          :role="hasTableRoles ? 'columnheader' : undefined"
          :aria-colindex="hasTableRoles ? visibleColumns.length + 1 : undefined"
        >
          <span class="sr-only">{{ $t('table.rowActions') }}</span>
        </div>
        <!-- Filler -->
        <div
          v-if="isContentVerticallyScrollable"
          aria-hidden="true"
          :style="{ minWidth: `${scrollbarWidth}px` }"
        />
      </template>
    </div>

    <template v-if="!isCardView">
      <!-- Splitters -->
      <!-- Active splitter -->
      <!-- Teleported, as the table's container query makes it the fixed guide's containing block, which clips it to the header -->
      <Teleport
        v-if="activeSplitter"
        to="body"
      >
        <span
          data-slot="splitter-active"
          class="splitter splitter--active"
          :class="classes.splitterActive"
          :style="{
            left: `${activeSplitter.left - 4}px`,
            top: `${activeSplitter.top}px`,
            height: `${activeSplitter.height}px`,
          }"
        />
      </Teleport>

      <!-- Columns splitters -->
      <template v-else>
        <div
          v-for="splitter in columnSplitters"
          :key="splitter.field"
          aria-hidden="true"
          data-slot="splitter"
          class="splitter"
          :class="classes.splitter"
          :data-last="splitter.column === visibleColumns[visibleColumns.length - 1] || undefined"
          :style="{ left: getSplitterLeft(splitter) }"
          @pointerdown.stop.prevent="handleSplitterPointerDown(splitter, $event)"
        />
      </template>
    </template>
  </HorizontalScroller>
</template>

<style scoped lang="scss">
@use './styles/frozen-edge-shadow' as *;

.table-header.arrows--inside :deep(.arrow--left) {
  left: var(--table-frozen-width, 0px);
}

.row-actions-header {
  flex: 0 0 var(--table-row-actions-width, var(--table-default-row-actions-width));
  width: var(--table-row-actions-width, var(--table-default-row-actions-width));

  &[data-frozen] {
    position: sticky;
    right: 0;
    z-index: 1;
  }
}

[data-scroll-right] .row-actions-header[data-frozen] {
  border-left-width: 1px;
  @include frozen-edge-shadow(-1);
}
</style>
