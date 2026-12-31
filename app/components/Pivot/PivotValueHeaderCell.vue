<script setup lang="ts">
// Types
import type { IPivotValueHeaderCell } from './types/pivot-value-column-item.type'

// Functions
import { isPivotColumnHeaderHidden } from './functions/pivot-column-collapse'
import { isValueHeaderCellCollapsible } from './functions/is-value-header-cell-collapsible'
import { getPivotGroupKeyValue } from './functions/pivot-group-key'
import { getPivotGroupLabel } from './functions/pivot-grouping'

// Store
import { usePivotStore } from './stores/pivot.store'

type IProps = {
  cell: IPivotValueHeaderCell
}

const props = defineProps<IProps>()

const { columns, classes, state, currentLocaleCode, displayTimeZone, groupKeyTypes } = usePivotStore()

const columnField = computed(() => {
  const index = props.cell.columnFieldIndex

  if (index === undefined) {
    return undefined
  }

  return columns.value[index]
})

const isCollapsible = computed(() => {
  return isValueHeaderCellCollapsible({ columns: columns.value, cell: props.cell })
})

const isHidden = computed(() => {
  if (!props.cell.groupId) {
    return false
  }

  return isPivotColumnHeaderHidden(
    props.cell.groupId,
    state.value.collapsedColumnGroupIds,
  )
})

const formattedLabel = computed(() => {
  const field = columnField.value

  if (!field) {
    return props.cell.label
  }

  const groupLabel = getPivotGroupLabel({
    fields: columns.value,
    level: props.cell.columnFieldIndex!,
    key: props.cell.label,
    locale: currentLocaleCode.value,
  })

  if (groupLabel !== undefined) {
    return groupLabel
  }

  // Group keys are raw (dates are day timestamps); format via the column field for Table-like display,
  // in the zone the keys were grouped in
  return formatValue(getPivotGroupKeyValue(props.cell.label, field.dataType, groupKeyTypes), undefined, {
    dataType: field.dataType,
    format: field.format,
    localeIso: currentLocaleCode.value,
    timeZone: displayTimeZone.value,
    source: { type: 'component', name: 'PivotValueHeaderCell' },
  })
})
</script>

<template>
  <div
    data-slot="value-header-cell"
    class="pivot-value-header-cell"
    :class="classes.valueHeaderCell"
    :data-collapsible="isCollapsible || undefined"
    :title="formattedLabel"
  >
    <PivotCollapseBtn
      v-if="isCollapsible && !isHidden && cell.groupId"
      :group-id="cell.groupId"
      axis="column"
    />

    <span
      v-if="!isHidden"
      class="truncate"
    >
      {{ formattedLabel }}
    </span>
  </div>
</template>
