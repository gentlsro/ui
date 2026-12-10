<script setup lang="ts" vapor>
// Models
import type { TableColumn } from '../models/table-column.model'

// Store
import { useTableStore } from '../stores/table.store'

// Functions
import { tableSetColumnSort } from '../functions/table-set-column-sort'

type IProps = {
  column: TableColumn
}

const props = defineProps<IProps>()

// Store
const { internalColumns } = useTableStore()

// Layout
const column = toRef(props, 'column')

function handleSort(sort?: 'asc' | 'desc', ev?: MouseEvent) {
  const nextSort = sort !== undefined && column.value.sort === sort ? undefined : sort

  // With shift, the column joins (or leaves) the multi-sort
  if (ev?.shiftKey) {
    tableSetColumnSort(internalColumns.value, column.value, nextSort)
  } else {
    column.value.sort = nextSort

    internalColumns.value.forEach(col => {
      if (col !== column.value || nextSort === undefined) {
        col.sort = undefined
        col.sortOrder = undefined
      } else {
        col.sortOrder = 1
      }
    })
  }
}

// Styles
const optionClass = [
  'sorting__option h-7 min-h-7! rounded-sm text-xs font-medium text-subtle transition-colors',
  'hover:text-ink aria-pressed:bg-elevated aria-pressed:text-primary-ink aria-pressed:shadow-xs',
  'dark:aria-pressed:bg-primary/25 dark:aria-pressed:text-white',
]
</script>

<template>
  <div class="sorting flex flex-col gap-1.5 px-3 py-2.5">
    <!-- Title -->
    <div class="flex min-h-5 items-center gap-2">
      <span class="grow text-[0.65rem] font-semibold tracking-wider text-subtle uppercase">
        {{ $t('general.sorting.self') }}
      </span>

      <Btn
        v-if="column.sort"
        :label="$t('general.sorting.clear')"
        size="xs"
        no-uppercase
        class="sorting__clear h-5! min-h-5! rounded-sm px-1.5! text-[0.6875rem]! font-medium text-subtle hover:bg-danger/10 hover:text-danger-ink"
        @click="handleSort(undefined, $event)"
      />
    </div>

    <!-- Segmented sort direction control -->
    <div class="grid grid-cols-2 gap-0.5 rounded-custom border border-line-soft bg-surface-muted p-0.5">
      <!-- Ascending -->
      <Btn
        :label="$t('general.sorting.asc')"
        size="xs"
        no-uppercase
        no-hover-effect
        icon="i-lucide:arrow-up-narrow-wide size-3.5!"
        :class="optionClass"
        :aria-pressed="column.sort === 'asc'"
        data-cy="sort-asc"
        @click="handleSort('asc', $event)"
      />

      <!-- Descending -->
      <Btn
        :label="$t('general.sorting.desc')"
        size="xs"
        no-uppercase
        no-hover-effect
        icon="i-lucide:arrow-down-wide-narrow size-3.5!"
        :class="optionClass"
        :aria-pressed="column.sort === 'desc'"
        data-cy="sort-desc"
        @click="handleSort('desc', $event)"
      />
    </div>
  </div>
</template>
