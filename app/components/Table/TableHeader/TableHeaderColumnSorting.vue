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
  // With shift, the column joins (or leaves) the multi-sort
  if (ev?.shiftKey) {
    tableSetColumnSort(internalColumns.value, column.value, sort)
  } else {
    column.value.sort = sort

    internalColumns.value.forEach(col => {
      if (col !== column.value || sort === undefined) {
        col.sort = undefined
        col.sortOrder = undefined
      } else {
        col.sortOrder = 1
      }
    })
  }
}

// Styles
const optionClass = 'sorting__option rounded-md border border-line/60 font-medium text-muted hover:bg-hover aria-pressed:bg-primary/10 aria-pressed:text-primary-ink dark:aria-pressed:bg-primary/40 dark:aria-pressed:text-white'
</script>

<template>
  <div class="sorting flex flex-col gap-2 p-3 pb-2">
    <!-- Title -->
    <div class="flex min-h-6 items-center gap-2">
      <span class="grow text-xs font-medium text-subtle">
        {{ $t('general.sorting.self') }}
      </span>

      <Btn
        v-if="column.sort"
        :label="$t('general.sorting.clear')"
        size="xs"
        no-uppercase
        class="sorting__clear rounded-md font-medium text-subtle hover:bg-danger/8 hover:text-danger-ink"
        @click="handleSort(undefined, $event)"
      />
    </div>

    <!-- Content: the two directions side by side, the active one tinted -->
    <div class="grid grid-cols-2 gap-1">
      <!-- Ascending -->
      <Btn
        :label="$t('general.sorting.asc')"
        size="sm"
        no-uppercase
        icon="i-lucide:arrow-up-narrow-wide"
        :class="optionClass"
        :aria-pressed="column.sort === 'asc'"
        data-cy="sort-asc"
        @click="handleSort('asc', $event)"
      />

      <!-- Descending -->
      <Btn
        :label="$t('general.sorting.desc')"
        size="sm"
        no-uppercase
        :class="optionClass"
        icon="i-lucide:arrow-down-wide-narrow"
        :aria-pressed="column.sort === 'desc'"
        data-cy="sort-desc"
        @click="handleSort('desc', $event)"
      />
    </div>
  </div>
</template>
