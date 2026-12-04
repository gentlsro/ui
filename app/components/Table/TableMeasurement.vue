<script setup lang="ts" vapor>
import type { ITableProps } from './types/table-props.type'
import type { TableMeasurementRequest } from './composables/useRenderTemporaryTableCell'
import { getTableClasses } from './table.theme'
import { tableIsNumericColumn } from './functions/table-is-numeric-column'
import Checkbox from '../Checkbox/Checkbox.vue'
import { isBooleanDataType, parseBool } from '#imports'

const props = defineProps<{
  request: TableMeasurementRequest
  customData?: Record<string, unknown>
  timeZone?: string
}>()
const emit = defineEmits<{ ready: [element: HTMLElement] }>()
const element = useTemplateRef<HTMLElement>('element')
const { currentLocaleCode } = useLocale()
const column = computed(() => props.request.col)
const ui = computed<ITableProps['ui']>(() => props.request.ui ?? getComponentProps('table').ui?.())
const classes = computed(() => getTableClasses(ui.value))
const isHeader = computed(() => props.request.kind === 'header')
const value = computed(() => isHeader.value
  ? undefined
  : column.value.valueGetter(props.request.row))
const formattedValue = computed(() => formatValue(value.value, props.request.row, {
  format: column.value.format,
  dataType: column.value.dataType,
  comparator: column.value.comparator,
  localeIso: currentLocaleCode.value,
  source: { type: 'component', name: 'TableRow' },
  timeZone: props.timeZone,
}))

const cellProps = computed(() => ({
  row: props.request.row,
  column: column.value,
  value: value.value,
  index: props.request.index ?? 0,
  customData: props.customData,
}))

const cellClass = computed(() => {
  const col = column.value
  if (isHeader.value) {
    return [classes.value.headerCell, col.headerClass]
  }

  return [classes.value.cell, typeof col.cellClass === 'function' ? col.cellClass(props.request.row) : col.cellClass]
})

const cellStyle = computed(() => {
  const col = column.value
  if (isHeader.value) {
    return col.headerStyle
  }

  return typeof col.cellStyle === 'function' ? col.cellStyle(props.request.row) : col.cellStyle
})

const innerClass = computed(() => isHeader.value ? classes.value.headerCellInner : classes.value.cellInner)

// Preserve the two-line header sizing policy used by autofit.
const headerLabel = computed(() => {
  const label = column.value._label
  const words = label.split(' ')
  if (label.length <= 16 || words.length <= 1) {
    return label
  }

  const middle = Math.floor(words.length / 2)
  const first = words.slice(0, middle).join(' ')
  const second = words.slice(middle).join(' ')

  return first.length >= second.length ? first : second
})
const hasFilterButton = computed(() => !column.value.isHelperCol
  && !column.value.nonInteractive
  && (column.value.filterable || column.value.sortable))
const displayComponent = computed(() => column.value.displayComponent)
const displayProps = computed(() => typeof displayComponent.value?.props === 'function'
  ? displayComponent.value.props(cellProps.value)
  : displayComponent.value?.props)

onMounted(() => {
  if (element.value) {
    emit('ready', element.value)
  }
})
</script>

<template>
  <div
    ref="element"
    data-table-measurement
    aria-hidden="true"
    inert
    class="table-measurement"
    :class="[cellClass, { 'table-measurement--header': isHeader }]"
    :style="cellStyle"
    :data-numeric="tableIsNumericColumn(column) || undefined"
  >
    <template v-if="isHeader">
      <span
        :class="innerClass"
      >{{ headerLabel }}</span>
      <div
        v-if="hasFilterButton"
        class="table-measurement__filter"
      />
    </template>
    <slot
      v-else
      v-bind="cellProps"
    >
      <Component
        :is="displayComponent.component"
        v-if="displayComponent"
        v-bind="displayProps"
      />
      <Checkbox
        v-else-if="isBooleanDataType(column.dataType)"
        :model-value="value === null ? null : parseBool(value) === true"
        :label="formattedValue"
        size="sm"
        readonly
        no-hover-effect
        :ui="{ label: 'text-[0.8125rem]' }"
      />
      <span
        v-else
        :class="innerClass"
      >{{ formattedValue }}</span>
    </slot>
  </div>
</template>

<style scoped>
.table-measurement {
  --colWidth: auto;

  position: fixed;
  top: 0;
  left: 0;
  display: flex;
  align-items: center;
  width: max-content !important;
  max-width: none !important;
  visibility: hidden;
  pointer-events: none;
}

.table-measurement__filter {
  /* (the header's real xs filter button: a wider guess left every header ~12px too wide) */
  flex-shrink: 0;
  width: 24px;
  height: 24px;
}
</style>
