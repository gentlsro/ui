<script setup lang="ts" vapor>
// Types
import type { ITableTotal } from './types/table-total.type'

// Models
import type { TableColumn } from './models/table-column.model'

// Functions
import { tableIsNumericColumn } from './functions/table-is-numeric-column'

// Store
import { useTableStore } from './stores/table.store'

type IProps = {
  column: TableColumn
  total?: ITableTotal
  /** The cell names the row ("Total"), so it starts where the row does, whatever the column's alignment */
  label?: boolean
}

const props = defineProps<IProps>()

// Utils
const { currentLocale } = useLocale()
const { getColumnWidth, getFrozenStyle, displayTimeZone, classes, hasTableRoles, cellRole, columnIndexByField } = useTableStore()

const totalsCellStyle = computed(() => {
  return {
    ...props.column.totalsCellStyle,
    ...getFrozenStyle(props.column),
    '--colWidth': getColumnWidth(props.column),
  }
})

const hasValue = computed(() => !isNil(props.total?.value))

const valueFormatted = computed(() => {
  if (!hasValue.value) {
    return ''
  }

  return formatValue(props.total?.value, undefined, {
    dataType: props.total?.dataType,
    localeIso: currentLocale.value.code,
    source: { type: 'component', name: 'TableTotalsCell' },
    timeZone: displayTimeZone.value,
  })
})

// The column header already names the value, so only a different label is shown
const totalLabel = computed(() => {
  const label = typeof props.total?.label === 'function'
    ? props.total?.label()
    : props.total?.label

  return label && label !== props.column._label ? label : undefined
})
</script>

<template>
  <div
    data-slot="totals-cell"
    class="th"
    :class="[classes.totalsCell, column.totalsCellClass]"
    :style="totalsCellStyle"
    :data-numeric="tableIsNumericColumn(column) || undefined"
    :data-label="label || undefined"
    :role="hasTableRoles ? cellRole : undefined"
    :aria-colindex="hasTableRoles ? columnIndexByField.get(column.field) : undefined"
  >
    <slot>
      <span
        data-slot="totals-inner"
        class="th__totals-inner"
        :class="classes.totalsInner"
      >
        <span
          v-if="totalLabel"
          class="font-normal whitespace-nowrap text-subtle"
        >{{ totalLabel }}</span>
        <span
          v-if="hasValue"
          class="font-semibold"
        >{{ valueFormatted }}</span>
      </span>
    </slot>
  </div>
</template>
