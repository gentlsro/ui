<script setup lang="ts">
// Models
import type { TableColumn } from '../models/table-column.model'

// Store
import { useTableStore } from '../stores/table.store'
import { getListItemKey } from '../../List/functions/helpers'

// Functions
import { tableIsNumericColumn } from '../functions/table-is-numeric-column'

// Components
import TableExpandAllBtn from '../TableExpandAllBtn.vue'

type IProps = {
  column: TableColumn
  /** The last cell of the header (no column line after it) */
  last?: boolean
}

const props = defineProps<IProps>()

// Store
const {
  rowKey,
  rows,
  selection,
  selectionConfig,
  selectionByKey,
  features,
  isCardView,
  getColumnWidth,
  frozenOffsets,
  getFrozenStyle,
  classes,
  hasTableRoles,
  columnIndexByField,
} = useTableStore()

// Grid semantics
const ariaSort = computed(() => {
  if (!hasTableRoles.value || !props.column.sortable) {
    return
  }

  return props.column.sort === 'asc' ? 'ascending' : props.column.sort === 'desc' ? 'descending' : 'none'
})

// Layout
const hasFilterBtn = computed(() => {
  if (props.column.isHelperCol || props.column.nonInteractive) {
    return false
  }

  return props.column.filterable || props.column.sortable
})

// Freeze button
const hasFreezeBtn = computed(() => {
  const featureIncludesFreeze = features.value?.includes('freeze')
  const col = props.column

  return !col.isHelperCol
    && featureIncludesFreeze
    && !col.noFreeze
})

// Visuals
const isNumeric = computed(() => !isCardView.value && tableIsNumericColumn(props.column))

const headerStyle = computed(() => {
  return {
    ...props.column.headerStyle,
    ...getFrozenStyle(props.column),
    '--colWidth': isCardView.value ? 'auto' : getColumnWidth(props.column),
  }
})

const headerCellInnerClass = computed(() => [classes.value.headerCellInner, isCardView.value && 'px-2'])

// Selection
const selectionKey = computed(() => {
  return selectionConfig.value?.selectionKey ?? rowKey.value
})

const selectableRows = computed(() => {
  return rows.value.filter(row => !selectionConfig.value?.disabled?.(row))
})

const selectableRowKeys = computed(() => {
  return selectableRows.value.map(row => getListItemKey(row, selectionKey.value))
})

// Only the loaded rows count: rows selected on another page do not show here
const selectionState = computed(() => {
  const isAnySelected = rows.value.some(row => selectionByKey.value[getListItemKey(row, selectionKey.value)])

  if (!isAnySelected) {
    return false
  }

  const isAllSelected = !!selectableRowKeys.value.length
    && selectableRowKeys.value.every(key => selectionByKey.value[key])

  return isAllSelected ? true : null
})

function handleSelect() {
  if (!selectableRowKeys.value.length) {
    return
  }

  // The rows of other pages, and disabled ones, keep their selection. Compared as strings, like `selectionByKey`
  const loadedKeys = new Set(selectableRowKeys.value.map(String))
  const model = Array.isArray(selection.value) ? selection.value : isNil(selection.value) ? [] : [selection.value]
  const kept = model.filter(item => !loadedKeys.has(String(getListItemKey(item, selectionKey.value))))

  // All selectable rows selected → deselect them
  if (selectionState.value === true) {
    selectionConfig.value?.onSelectAll?.([])
    selection.value = kept

    return
  }

  // No rows or some rows selected (indeterminate) → select all selectable rows
  const toSelect = selectableRowKeys.value.map((key, idx) => {
    return selectionConfig.value?.emitKey ? key : selectableRows.value[idx]
  })

  selectionConfig.value?.onSelectAll?.(toSelect)
  selection.value = [...kept, ...toSelect]
}
</script>

<template>
  <div
    data-slot="header-cell"
    class="th"
    :class="[classes.headerCell, column.headerClass]"
    :style="headerStyle"
    :data-column="column.field"
    :data-numeric="isNumeric || undefined"
    :data-helper="column.isHelperCol || undefined"
    :data-last="last || undefined"
    :data-frozen="column.field in frozenOffsets || undefined"
    :data-frozen-edge="(!isCardView && column.frozen) || undefined"
    :title="column._label"
    :role="hasTableRoles ? 'columnheader' : undefined"
    :aria-colindex="hasTableRoles ? columnIndexByField.get(column.field) : undefined"
    :aria-sort="ariaSort"
  >
    <slot
      :column="column"
      :ui="{ headerCellInner: headerCellInnerClass }"
    >
      <template v-if="column.field === '_expandable'">
        <span class="sr-only">{{ $t('table.detailsColumn') }}</span>
        <TableExpandAllBtn />
      </template>

      <template v-else-if="column.field === '_selectable'">
        <Checkbox
          v-if="selectionConfig?.multi"
          :aria-label="$t('table.selectAllRows')"
          :model-value="selectionState"
          @update:model-value="handleSelect"
        />
      </template>

      <span
        v-else
        data-slot="header-cell-inner"
        class="th__inner"
        :class="headerCellInnerClass"
      >
        {{ column._label }}
      </span>
    </slot>

    <div
      v-if="hasFilterBtn || hasFreezeBtn"
      data-slot="header-actions"
      class="th__actions"
      :class="classes.headerActions"
    >
      <TableHeaderFreezeBtn
        v-if="hasFreezeBtn"
        :column
      />

      <TableHeaderFilterBtn
        v-if="hasFilterBtn"
        :column
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '../styles/frozen-edge-shadow' as *;

[data-scroll-left] .th[data-frozen-edge] {
  border-right-width: 1px;
  @include frozen-edge-shadow(1);
}
</style>
