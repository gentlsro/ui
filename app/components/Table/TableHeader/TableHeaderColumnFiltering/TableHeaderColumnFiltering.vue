<script setup lang="ts">
import type { ComparatorEnum } from '$comparatorEnum'

// Types
import type { ITableFilterItem } from '../../types/table-filter-item.type'

// Models
import type { TableColumn } from '../../models/table-column.model'

// Functions
import { getAvailableComparators } from '../../functions/get-available-comparators'

type IProps = {
  column: TableColumn
  modifyFnc?: (filter: ITableFilterItem, debounceMs?: number) => void
  removeFnc?: (filter: ITableFilterItem) => void
}

const props = defineProps<IProps>()

// Constants
const BOOLEANISH_COMPARATORS = getBooleanishComparators()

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

const activeFilterCount = computed(() => {
  const nonValueComparators = getNonValueComparators()

  return interactiveFilters.value.filter(filter => {
    const isEmptyValue = isNil(filter.value) || filter.value === ''
    const isEmptyArray = Array.isArray(filter.value) && !filter.value.length

    return (!isEmptyValue && !isEmptyArray) || nonValueComparators.includes(filter.comparator)
  }).length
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
    return filter.comparator === column.value.comparator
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

// Like removing one condition, clearing edits only the draft and lets the menu sync the column;
// writing the column in the same tick left the menu showing the cleared conditions
function handleClearFilter() {
  const removed = interactiveFilters.value

  column.value.clearFilters()
  removed.forEach(filter => props.removeFnc?.(filter as ITableFilterItem))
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
  <div class="filtering flex flex-col">
    <div class="flex flex-col gap-2 px-3 py-2.5">
      <!-- Title -->
      <div class="flex min-h-5 items-center gap-1.5">
        <span class="text-[0.65rem] font-semibold tracking-wider text-subtle uppercase">
          {{ $t('general.filter', 2) }}
        </span>

        <span
          v-if="activeFilterCount > 0"
          class="inline-grid h-4 min-w-4 place-items-center rounded-full bg-primary/14 px-1 text-[0.625rem] font-semibold tabular-nums text-primary-ink"
        >
          {{ activeFilterCount }}
        </span>

        <span class="flex-1" />

        <!-- Clear filter -->
        <Btn
          v-if="interactiveFilters.length"
          :label="$t('general.clearFilter')"
          size="xs"
          no-uppercase
          class="filtering__clear h-5! min-h-5! rounded-sm px-1.5! text-[0.6875rem]! font-medium text-subtle hover:bg-danger/10 hover:text-danger-ink"
          @click="handleClearFilter"
        />
      </div>

      <!-- Content -->
      <div class="filtering__content flex flex-col gap-1.5 empty:hidden">
        <template
          v-for="(item, index) in interactiveFilters"
          :key="item.id"
        >
          <div
            v-if="index > 0"
            class="flex items-center gap-2 py-0.5"
            aria-hidden="true"
          >
            <span class="h-px flex-1 bg-line-soft" />
            <span class="text-[0.625rem] font-semibold tracking-wider text-subtle/80 uppercase">
              {{ $t('queryBuilder.and') }}
            </span>
            <span class="h-px flex-1 bg-line-soft" />
          </div>

          <TableHeaderColumnFilteringItem
            :ref="target => setFilteringItem(item.id, target)"
            :item
            :column
            :modify-fnc
            @remove:item="handleRemoveFilter(item)"
          />
        </template>
      </div>
    </div>

    <!-- Footer: Add condition -->
    <div
      v-if="hasUnusedComparator"
      class="sticky bottom-0 z-1 flex items-center justify-between gap-2 border-t border-line-soft bg-elevated px-2.5 py-1.5"
    >
      <Btn
        size="xs"
        no-uppercase
        no-dim
        icon="i-material-symbols:add-rounded size-4!"
        class="filtering__add h-6.5! min-h-6.5! rounded-sm px-2! text-xs! font-medium text-primary-ink hover:bg-primary/10"
        :label="$t('table.addFilter')"
        @click="handleAddFilter"
      />

      <kbd
        aria-hidden="true"
        class="rounded-sm border border-line bg-elevated px-1 font-mono text-[0.625rem] text-subtle"
      >
        ⌘↵
      </kbd>
    </div>
  </div>
</template>
