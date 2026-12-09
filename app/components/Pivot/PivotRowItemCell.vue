<script setup lang="ts" vapor generic="T extends IItem = IItem">
// Types
import type { IPivotRowItemCell } from './types/pivot-row-item-cell.type'

// Functions
import { resolvePivotRowItemCell } from './functions/pivot-resolve-row-item-cell'

// Store
import { usePivotStore } from './stores/pivot.store'

type IProps = {
  item: IPivotRowItemCell<T>
  groupIds: string[]
  groupPath: string[]
  promotedLevels: number[]
}

const props = defineProps<IProps>()

// Store
const {
  rows,
  measureRowColumn,
  showMeasureColumn,
  state,
  currentLocaleCode,
  displayTimeZone,
  labels,
  classes,
  getRowLayoutWidth,
} = usePivotStore<T>()

const resolved = computed(() => {
  return resolvePivotRowItemCell({
    item: props.item,
    groupIds: props.groupIds,
    groupPath: props.groupPath,
    promotedLevels: props.promotedLevels,
    rows: rows.value,
    collapsedGroupIds: state.value.collapsedGroupIds,
    localeIso: currentLocaleCode.value,
    labels: labels.value,
    formatCellValue: ({ value, row, dataType, format, localeIso }) => {
      return formatValue(value, row, {
        dataType,
        format,
        localeIso,
        // The zone its date group was keyed in
        timeZone: displayTimeZone.value,
        source: { type: 'component', name: 'PivotRowItemCell' },
      })
    },
  })
})

const rowItemCellWidth = computed(() => {
  let width = props.item.row && getRowLayoutWidth(props.item.row)

  if (props.item.kind === 'valueLabel' && showMeasureColumn.value) {
    width = measureRowColumn.value.widthResolved
  }

  return width
})
</script>

<template>
  <div
    data-slot="row-item-cell"
    class="pivot-row-item-cell"
    :class="classes.rowItemCell"
    :style="{ width: rowItemCellWidth }"
    :data-kind="item.kind"
    :data-collapsible="resolved.isCollapsible || undefined"
  >
    <PivotCollapseBtn
      v-if="resolved.isCollapsible && !resolved.isHidden"
      :group-id="resolved.collapseGroupId"
    />

    <span
      v-if="resolved.showContent && resolved.displayValue !== ''"
      class="min-w-0 truncate"
    >
      {{ resolved.displayValue }}
    </span>
  </div>
</template>
