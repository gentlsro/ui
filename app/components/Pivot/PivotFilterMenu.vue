<script setup lang="ts" vapor generic="T extends IItem = IItem">
import { ComparatorEnum } from '$comparatorEnum'

// Types
import type { ITableFilterItem } from '../Table/types/table-filter-item.type'

// Models
import type { PivotItem } from './models/pivot-item.model'

// Functions
import { getDataTypeMeta } from '../../functions/data-type-meta'
import { getAvailableComparators } from '../Table/functions/get-available-comparators'
import {
  getNextPivotFilterComparator,
  hasPivotItemActiveFilters,
  pivotItemToTableColumn,
} from './functions/pivot-filter-usage'

// Store
import { usePivotStore } from './stores/pivot.store'

type IProps = {
  item: PivotItem<T>
}

const props = defineProps<IProps>()

const { syncPivotItemFilters } = usePivotStore<T>()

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
  if (timeout !== undefined) {
    pruneEmptyFilters()
  }

  isMounted.value = false
  filteringItems.clear()
})

const item = toRef(props, 'item')
const columnCopy = shallowRef(pivotItemToTableColumn(item.value))

const interactiveFilters = computed(() => {
  return columnCopy.value.filters.filter(filter => !filter.nonInteractive)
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
  const availableComparators = getAvailableComparators(columnCopy.value.dataType, {
    includeSelectorComparators: !!columnCopy.value.getDistinctData,
    extraComparators: columnCopy.value.extraComparators,
    allowedComparators: columnCopy.value.comparators,
  })

  const columnComparators = columnCopy.value.filters.flatMap(filter => {
    const isBooleanishComparator = getBooleanishComparators().includes(filter.comparator)

    return isBooleanishComparator ? getBooleanishComparators() : [filter.comparator]
  })

  return availableComparators.some(comparator => {
    return !columnComparators.includes(comparator)
  })
})

const isFiltered = computed(() => hasPivotItemActiveFilters(item.value))
const dataTypeMeta = computed(() => getDataTypeMeta(item.value.dataType))

const activeFilterCount = computed(() => {
  const nonValueComparators = getNonValueComparators()

  return interactiveFilters.value.filter(filter => {
    const isEmptyValue = isNil(filter.value) || filter.value === ''
    const isEmptyArray = Array.isArray(filter.value) && !filter.value.length

    return (!isEmptyValue && !isEmptyArray) || nonValueComparators.includes(filter.comparator)
  }).length
})

function refreshColumnCopy() {
  columnCopy.value = pivotItemToTableColumn(item.value)
}

function replaceColumnCopyFilters(filters: FilterItem<T>[]) {
  const column = columnCopy.value

  columnCopy.value = new TableColumn<T>({
    field: column.field as TableColumn<T>['field'],
    dataType: column.dataType,
    label: column.label,
    comparator: column.comparator,
    filters,
    comparators: column.comparators,
    extraComparators: column.extraComparators,
    format: column.format,
    getDistinctData: column.getDistinctData,
    filterComponent: column.filterComponent,
  })
}

function handleAddFilter() {
  const comparators = getAvailableComparators(columnCopy.value.dataType, {
    includeSelectorComparators: !!columnCopy.value.getDistinctData,
    extraComparators: columnCopy.value.extraComparators,
    allowedComparators: columnCopy.value.comparators,
  })

  const comparator = getNextPivotFilterComparator(columnCopy.value, comparators)

  replaceColumnCopyFilters([
    ...columnCopy.value.filters,
    new FilterItem<T>({
      field: columnCopy.value.field as ITableFilterItem<T>['field'],
      dataType: columnCopy.value.dataType,
      comparator: comparator ?? ComparatorEnum.EQUAL,
    }),
  ])
}

function handleRemoveFilter(filter: FilterItem<T>) {
  replaceColumnCopyFilters(columnCopy.value.filters.filter(f => f.id !== filter.id))
  syncFilters()
}

function handleClearFilter() {
  replaceColumnCopyFilters([])
  syncFilters()
}

let timeout: ReturnType<typeof setTimeout> | undefined
onScopeDispose(() => clearTimeout(timeout))

function modifyFnc(_filter: ITableFilterItem<T>, debounceMs?: number) {
  debouncedSync(debounceMs ?? 300)
}

function debouncedSync(ms: number) {
  clearTimeout(timeout)

  timeout = setTimeout(() => {
    syncFilters()
  }, ms)
}

function syncFilters() {
  syncPivotItemFilters(item.value, columnCopy.value)
}

function pruneEmptyFilters() {
  if (timeout !== undefined) {
    clearTimeout(timeout)
    timeout = undefined
  }

  replaceColumnCopyFilters(columnCopy.value.filters.filter(filter => {
    const isNonValueComparator = getNonValueComparators().includes(filter.comparator)
    const isEmptyValue = isNil(filter.value) || filter.value === ''
    const isEmptyArray = Array.isArray(filter.value) && !filter.value.length

    return (
      (!isEmptyValue && !isEmptyArray)
      || isNonValueComparator
      || filter.nonInteractive
    )
  }))

  syncFilters()
}

watch(item, () => {
  refreshColumnCopy()
}, { deep: true })

onMounted(() => {
  isMounted.value = true
  if (!columnCopy.value.filters.length) {
    handleAddFilter()
  } else if (interactiveFilters.value.length === 1) {
    filteringItems.get(interactiveFilters.value[0]!.id)?.focus?.()
  }
})

defineExpose({
  isFiltered,
  refreshColumnCopy,
  pruneEmptyFilters,
})
</script>

<template>
  <div class="pivot-filter-menu flex flex-col">
    <!-- Field header -->
    <header class="sticky top-0 z-1 flex shrink-0 items-center gap-2 border-b border-line-soft bg-elevated px-3 py-2">
      <span
        class="grid size-5 shrink-0 place-items-center rounded-sm"
        :class="dataTypeMeta.badgeClass"
      >
        <div
          class="size-3.25"
          :class="dataTypeMeta.icon"
          aria-hidden="true"
        />
      </span>
      <span class="min-w-0 flex-1 truncate text-xs font-semibold text-ink">
        {{ item._label }}
      </span>
    </header>

    <div class="flex flex-col gap-2 px-3 py-2.5">
      <div class="pivot-filter-menu__title flex min-h-5 items-center gap-1.5">
        <span class="pivot-filter-menu__title-label text-[0.65rem] font-semibold tracking-wider text-subtle uppercase">
          {{ $t('general.filter', 2) }}
        </span>

        <span
          v-if="activeFilterCount > 0"
          class="inline-grid h-4 min-w-4 place-items-center rounded-full bg-primary/14 px-1 text-[0.625rem] font-semibold tabular-nums text-primary-ink"
        >
          {{ activeFilterCount }}
        </span>

        <span class="flex-1" />

        <Btn
          v-if="interactiveFilters.length"
          :label="$t('general.clearFilter')"
          size="xs"
          no-uppercase
          class="h-5! min-h-5! rounded-sm px-1.5! text-[0.6875rem]! font-medium text-subtle hover:bg-danger/10 hover:text-danger-ink"
          @click="handleClearFilter"
        />
      </div>

      <div class="pivot-filter-menu__content flex flex-col gap-1.5 empty:hidden">
        <template
          v-for="(filterItem, index) in interactiveFilters"
          :key="filterItem.id"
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

          <PivotFilterMenuItem
            :ref="target => setFilteringItem(filterItem.id, target)"
            :item="filterItem"
            :column="columnCopy"
            :modify-fnc="modifyFnc"
            @remove:item="handleRemoveFilter(filterItem)"
          />
        </template>
      </div>
    </div>

    <!-- Footer: Add filter -->
    <div
      v-if="hasUnusedComparator"
      class="sticky bottom-0 z-1 flex items-center justify-between gap-2 border-t border-line-soft bg-elevated px-2.5 py-1.5"
    >
      <Btn
        size="xs"
        no-uppercase
        no-dim
        icon="i-material-symbols:add-rounded size-4!"
        class="h-6.5! min-h-6.5! rounded-sm px-2! text-xs! font-medium text-primary-ink hover:bg-primary/10"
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
