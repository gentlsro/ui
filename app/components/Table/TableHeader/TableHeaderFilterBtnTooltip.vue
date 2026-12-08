<script setup lang="ts" vapor>
import type { FloatingTarget } from '../../../composables/useFloatingUIUtils'

// Models
import type { TableColumn } from '../models/table-column.model'

// Store
import { useTableStore } from '../stores/table.store'

type IProps = {
  column: TableColumn

  /** The filter button the tooltip explains */
  referenceTarget?: FloatingTarget
}

defineProps<IProps>()

// Store
const { emptyValue } = useTableStore()
</script>

<template>
  <Tooltip
    :reference-target
    :offset="8"
  >
    <div
      flex="~ gap-2 col"
      w="70"
      p="t-2 b-1"
    >
      <!-- Column label -->
      <div flex="~ col">
        <span
          text="caption"
          font="semibold"
        >
          {{ column._label }}
        </span>

        <Separator />
      </div>

      <!-- Sorting -->
      <div
        v-if="column.sort"
        class="wrapper items-center"
      >
        <div :class="[column.sort === 'asc' ? 'i-ph:sort-descending-bold' : 'i-ph:sort-ascending-bold']" />
        <span text="xs">
          {{ $t(`general.sorting.${column.sort}`) }}
        </span>
      </div>

      <!-- Filters -->
      <template v-if="!!column.filterDbQuery.length">
        <div
          v-for="filter in column.filters"
          :key="filter.id"
          class="wrapper flex-col"
        >
          <!-- Comparator -->
          <span text="caption xs">
            {{ $t(`comparator.${filter.comparator.replaceAll('.', '|')}`) }}
          </span>

          <!-- Filter value -->
          <ValueFormatter
            :value="filter.value"
            :data-type="column.dataType"
            :empty-value
            :format="column.filterLabelFormat ?? column.format"
            :comparator="filter.comparator"
            :empty-value-string="$t('general.empty')"
            text="sm"
          />

          <span
            v-if="filter.nonInteractive"
            text="xs caption right"
            border="t-1 ca"
          >
            {{ $t('table.nonInteractiveFilter') }}
          </span>
        </div>
      </template>
    </div>
  </Tooltip>
</template>

<style scoped lang="scss">
.wrapper {
  @apply flex gap-1 p-x-2 p-y-1 border-ca border-dashed rounded-custom;
}
</style>
