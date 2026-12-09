<script setup lang="ts" vapor>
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
const rowKeys = computed(() => {
  return rows.value.map(row => getListItemKey(row, rowKey.value))
})

const selectionState = computed(() => {
  if (!selection.value || isEmpty(selection.value)) {
    return false
  }

  const isAllSelected = rowKeys.value.every(rowKey => {
    return selectionByKey.value[rowKey]
  })

  return isAllSelected ? true : null
})

function handleSelect() {
  // Some rows selected (indeterminate) → select all
  if (selectionState.value === null) {
    const toSelect = rowKeys.value.map((rowKey, idx) => {
      return selectionConfig.value?.emitKey ? rowKey : rows.value[idx]
    })

    selectionConfig.value?.onSelectAll?.(toSelect)
    selection.value = toSelect
  }

  // All rows selected → deselect all
  else if (selectionState.value === true) {
    selectionConfig.value?.onSelectAll?.([])
    selection.value = selectionConfig.value?.multi ? [] : undefined
  }

  // No rows selected → select all
  else {
    const toSelect = rowKeys.value.map((rowKey, idx) => {
      return selectionConfig.value?.emitKey ? rowKey : rows.value[idx]
    })

    selectionConfig.value?.onSelectAll?.(toSelect)
    selection.value = toSelect
  }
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
