<script setup lang="ts">
// Store
import { useTableStore } from './stores/table.store'

// Functions
import { tableGetPageRange } from './functions/table-get-page-range'

// Utils
const { formatNumber } = useNumber()

// Store
const {
  paginationConfig,
  currentPage,
  rows,
  totalRows,
  isTotalUnknown,
  classes,
} = useTableStore()

const pageSize = computed(() => paginationConfig.value?.pageSize ?? 1)

const pageRange = computed(() => {
  return tableGetPageRange({
    currentPage: currentPage.value,
    pageSize: pageSize.value,
    rowsCount: rows.value.length,
  })
})
</script>

<template>
  <div
    v-if="paginationConfig?.enabled"
    data-slot="total-rows"
    class="total-rows"
    :class="classes.totalRows"
  >
    <span :class="classes.totalRowsValue">
      {{ formatNumber(pageRange.from) }} -
      {{ formatNumber(pageRange.to) }}
    </span>

    {{ $t('general.outOf') }}

    <span :class="classes.totalRowsValue">{{ formatNumber(totalRows) }}{{ isTotalUnknown ? '+' : '' }}</span>

    {{ $t('general.row', totalRows || 0) }}
  </div>

  <div
    v-else
    data-slot="total-rows"
    class="total-rows"
    :class="classes.totalRows"
  >
    <span
      :class="classes.totalRowsValue"
      data-cy="current-rows"
    >
      {{ formatNumber(rows.length) }}
    </span>

    {{ $t('general.outOf') }}

    <span
      :class="classes.totalRowsValue"
      data-cy="total-rows"
    >
      {{ formatNumber(totalRows) }}{{ isTotalUnknown ? '+' : '' }}
    </span>

    {{ $t('general.row', totalRows || 0) }}
  </div>
</template>
