<script setup lang="ts">
import type { FloatingTarget } from '../../../composables/useFloatingUIUtils'

// Models
import type { TableColumn } from '../models/table-column.model'

// Store
import { useTableStore } from '../stores/table.store'

// Functions
import { tableFilterLabelFormat } from '../functions/table-filter-label-format'

type IProps = {
  column: TableColumn

  /** The filter button the tooltip explains */
  referenceTarget?: FloatingTarget
}

defineProps<IProps>()

// Store
const { emptyValue } = useTableStore()

// Styles
const wrapperClass = 'flex gap-1 rounded-custom px-2 py-1'
</script>

<template>
  <Tooltip
    :reference-target
    :offset="8"
  >
    <div class="flex w-70 flex-col gap-2 pt-2 pb-1">
      <!-- Column label -->
      <div class="flex flex-col">
        <span class="font-semibold text-subtle">
          {{ column._label }}
        </span>

        <Separator />
      </div>

      <!-- Sorting -->
      <div
        v-if="column.sort"
        class="items-center"
        :class="[wrapperClass]"
      >
        <div :class="column.sort === 'asc' ? 'i-lucide:arrow-up-narrow-wide' : 'i-lucide:arrow-down-wide-narrow'" />
        <span class="text-xs">
          {{ $t(`general.sorting.${column.sort}`) }}
        </span>
      </div>

      <!-- Filters -->
      <template v-if="!!column.filterDbQuery.length">
        <div
          v-for="filter in column.filters"
          :key="filter.id"
          class="flex-col"
          :class="[wrapperClass]"
        >
          <!-- Comparator -->
          <span class="text-xs text-subtle">
            {{ $t(`comparator.${filter.comparator.replaceAll('.', '|')}`) }}
          </span>

          <!-- Filter value -->
          <ValueFormatter
            :value="filter.value"
            :data-type="column.dataType"
            :empty-value
            :format="tableFilterLabelFormat(column)"
            :comparator="filter.comparator"
            :empty-value-string="$t('general.empty')"
            class="text-sm"
          />

          <span
            v-if="filter.nonInteractive"
            class="border-t border-line text-right text-xs text-subtle"
          >
            {{ $t('table.nonInteractiveFilter') }}
          </span>
        </div>
      </template>
    </div>
  </Tooltip>
</template>
