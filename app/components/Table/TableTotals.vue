<script setup lang="ts">
// Types
import type { ITableProps } from './types/table-props.type'

// Store
import { useTableStore } from './stores/table.store'

type IProps = Pick<ITableProps, 'totals'> & { hasRowActions?: boolean }

const props = defineProps<IProps>()

// Utils
const { fn } = useFn({
  source: { type: 'component', name: 'TableTotals' },
})

// Store
const tableStore = useTableStore()
const {
  totals,
  rows,
  totalsEl,
  totalsX,
  visibleColumns,
  classes,
  hasTableRoles,
  gridTotalsRowIndex,
} = tableStore

// Layout
const totalsByField = computed(() => {
  return totals.value?.reduce((agg, total) => {
    agg[total.field] = total

    return agg
  }, {} as Record<string, any>)
})

// The row is only worth showing when a visible column has a total
const hasVisibleTotals = computed(() => {
  return visibleColumns.value.some(col => totalsByField.value?.[col.field])
})

// The first data column (not the selection one) names the row, unless it has a total itself
const labelField = computed(() => {
  const field = visibleColumns.value.find(col => !col.isHelperCol)?.field

  return field && !totalsByField.value?.[field] ? field : undefined
})

// Data fetching
watch(
  [rows, () => props.totals],
  getTotals,
  { immediate: true },
)

async function getTotals() {
  if (typeof props.totals === 'function') {
    const tablePayload = tableStore.getFetchPayload()
    const totalsFnc = props.totals

    const res = await fn(() => {
      return totalsFnc({
        tablePayload,
        rows: rows.value,
        getStore: () => tableStore,
      })
    })

    totals.value = res
  } else if (props.totals) {
    totals.value = props.totals
  } else {
    totals.value = undefined
  }
}
</script>

<template>
  <HorizontalScroller
    v-if="hasVisibleTotals"
    ref="totalsEl"
    v-model:scroll-position="totalsX"
    data-slot="totals"
    class="table-totals"
    :class="classes.totals"
  >
    <div
      data-slot="totals-row"
      :class="classes.totalsRow"
      :role="hasTableRoles ? 'row' : undefined"
      :aria-rowindex="hasTableRoles ? gridTotalsRowIndex : undefined"
    >
      <TableTotalsCell
        v-for="col in visibleColumns"
        :key="col.field"
        :column="col"
        :total="totalsByField?.[col.field]"
        :label="col.field === labelField"
      >
        <span
          v-if="col.field === labelField"
          data-slot="totals-label"
          :class="classes.totalsLabel"
        >
          {{ $t('table.totalsLabel') }}
        </span>
      </TableTotalsCell>

      <div
        v-if="hasRowActions"
        aria-hidden="true"
        style="flex: 0 0 var(--table-row-actions-width, var(--table-default-row-actions-width))"
      />
    </div>
  </HorizontalScroller>
</template>
