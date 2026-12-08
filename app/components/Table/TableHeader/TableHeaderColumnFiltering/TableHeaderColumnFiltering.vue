<script setup lang="ts" vapor>
import { ComparatorEnum } from '$comparatorEnum'

// Types
import type { ITableFilterItem } from '../../types/table-filter-item.type'

// Models
import type { TableColumn } from '../../models/table-column.model'

// Functions
import { getAvailableComparators } from '../../functions/get-available-comparators'

// Store
import { useTableStore } from '../../stores/table.store'

type IProps = {
  column: TableColumn
  modifyFnc?: (filter: ITableFilterItem, debounceMs?: number) => void
  removeFnc?: (filter: ITableFilterItem) => void
}

const props = defineProps<IProps>()

// Constants
const BOOLEANISH_COMPARATORS = getBooleanishComparators()

// Store
const { internalColumns } = useTableStore()

// Layout
const isMounted = ref(false)
const filteringItems = new Map<string | number, { focus?: () => void }>()
function setFilteringItem(id: string | number, target: unknown) {
  if (target && typeof target === 'object' && 'focus' in target) {
    filteringItems.set(id, target as { focus?: () => void })
  } else {
    filteringItems.delete(id)
  }
}

onBeforeUnmount(() => {
  isMounted.value = false
  filteringItems.clear()
})
const column = toRef(props, 'column')

const interactiveFilters = computed(() => {
  return column.value.filters.filter(filter => !filter.nonInteractive)
})

// Keyed refs avoid relying on ref-array order after adding/removing filters.
watch(() => interactiveFilters.value.map(filter => filter.id), async (ids, previousIds) => {
  if (!isMounted.value) {
    return
  }

  const added = ids.find(id => !previousIds.includes(id))
  await nextTick()

  if (added && isMounted.value) {
    filteringItems.get(added)?.focus?.()
  }
}, { flush: 'post' })

const hasUnusedComparator = computed(() => {
  const availableComparators = getAvailableComparators(column.value.dataType, {
    includeSelectorComparators: !!column.value.getDistinctData,
    extraComparators: column.value.extraComparators,
    allowedComparators: column.value.comparators,
  })

  const columnComparators = column.value.filters.flatMap(filter => {
    const isBooleanishComparator = BOOLEANISH_COMPARATORS
      .includes(filter.comparator)

    return isBooleanishComparator ? BOOLEANISH_COMPARATORS : [filter.comparator]
  })

  return availableComparators.some(comparator => {
    return !columnComparators.includes(comparator)
  })
})

function handleAddFilter() {
  const comparators = getAvailableComparators(column.value.dataType, {
    includeSelectorComparators: !!column.value.getDistinctData,
    extraComparators: column.value.extraComparators,
    allowedComparators: column.value.comparators,
  })

  const isDefaultComparatorUsed = column.value.filters.some(filter => {
    return filter.comparator === ComparatorEnum.EQUAL
  })

  const firstUnusedComparator = comparators.find(comparator => {
    return !column.value.filters.some(filter => {
      return filter.comparator === comparator
    })
  })

  const comparator = isDefaultComparatorUsed
    ? firstUnusedComparator as ComparatorEnum
    : column.value.comparator

  column.value.filters = [
    ...column.value.filters,
    new FilterItem({ ...column.value, comparator }),
  ]
}

function handleRemoveFilter(filter: FilterItem) {
  props.removeFnc?.(filter as ITableFilterItem)
  column.value.filters = column.value.filters.filter(f => f.id !== filter.id)
}

function handleClearFilter() {
  column.value.clearFilters()
  const col = internalColumns.value.find(col => col.field === column.value.field)

  col?.clearFilters()
}

onMounted(() => {
  isMounted.value = true
  // We automatically add the first filter when the column has no filters
  if (!interactiveFilters.value.length) {
    handleAddFilter()
  } else if (interactiveFilters.value.length === 1) {
    filteringItems.get(interactiveFilters.value[0]!.id)?.focus?.()
  }
})
</script>

<template>
  <div class="filtering flex flex-col gap-2 p-3 pt-2">
    <!-- Title -->
    <div class="flex min-h-6 items-center gap-2">
      <span class="grow text-xs font-medium text-subtle">
        {{ $t('general.filter', 2) }}
      </span>

      <!-- Clear filter -->
      <Btn
        v-if="interactiveFilters.length"
        :label="$t('general.clearFilter')"
        size="xs"
        no-uppercase
        class="filtering__clear rounded-md font-medium text-subtle hover:bg-danger/8 hover:text-danger-ink"
        @click="handleClearFilter"
      />
    </div>

    <!-- Content -->
    <div class="filtering__content flex flex-col gap-3 empty:hidden">
      <TableHeaderColumnFilteringItem
        v-for="item in interactiveFilters"
        :ref="target => setFilteringItem(item.id, target)"
        :key="item.id"
        :item
        :column
        :modify-fnc
        @remove:item="handleRemoveFilter(item)"
      />
    </div>

    <!-- Add condition -->
    <Btn
      v-if="hasUnusedComparator"
      size="sm"
      no-uppercase
      no-dim
      icon="i-lucide:plus"
      class="filtering__add rounded-lg border border-dashed border-line font-medium text-muted hover:border-primary/60 hover:bg-primary/5 hover:text-primary-ink dark:hover:text-white"
      :label="$t('table.addFilter')"
      @click="handleAddFilter"
    />
  </div>
</template>
