<script setup lang="ts">
import { ComparatorEnum } from '$comparatorEnum'
import { klona } from 'klona/full'
// Types
import type { ITableFilterItem } from '../types/table-filter-item.type'

// Models
import type { TableColumn } from '../models/table-column.model'

// Functions
import { getDataTypeMeta } from '../../../functions/data-type-meta'
import { tableFilterValueChangeDebounce } from '../functions/table-filter-value-change-debounce'
import type { QuickEditor } from '../functions/table-quick-filter'
import {
  lowerBound,
  quickDate,
  quickEditor,
  quickNumberLabel,
  quickNumberOptions,
  quickUpperBound,
} from '../functions/table-quick-filter'
import { tableSetColumnSort } from '../functions/table-set-column-sort'

// Store
import { tableSlotsKey } from '../provide/table.provide'
import { useTableStore } from '../stores/table.store'

const props = defineProps<IProps>()

// Constants
const NON_VALUE_COMPARATORS = getNonValueComparators()

type IProps = {
  column: TableColumn
  quick?: boolean
}

// Store
const { modifiers, internalColumns, classes, features, quickFilters, getFilterComponent } = useTableStore()
const { filterValueChangeDebounce = tableFilterValueChangeDebounce } = modifiers.value ?? {}

// Layout
const filteringEl = useTemplateRef<HTMLElement>('filteringEl')
const filterBtnEl = useTemplateRef('filterBtnEl')
const column = toRef(props, 'column')
const columnCopy = ref(klona(column.value))
const isMenuOpen = ref(false)
const tableSlots = injectLocal(tableSlotsKey)
const { focused: isFocusedWithin } = useFocusWithin(filteringEl)

const pinned = computed(() => quickFilters.value?.includes(column.value.field))

function togglePin() {
  if (props.quick) {
    isMenuOpen.value = false
  }

  const fields = quickFilters.value ?? []
  const field = column.value.field
  quickFilters.value = pinned.value ? fields.filter(key => key !== field) : [...fields, field]
}

const activeFilters = computed(() => column.value.filterDbQuery.filter(filter => !filter.nonInteractive))

const { currentLocaleCode, currentLocale } = useLocale()
const choiceLabels = shallowRef(new Map<string | number, string>())
const shortcut = computed(() => {
  const col = column.value
  if (!props.quick || getFilterComponent.value?.(col, activeFilters.value[0] ?? new FilterItem(col))) {
    return 'conditions'
  }

  return quickEditor(col)
})

// Clearing a condition in the full editor must not swap out the editor mid-edit.
const editor = ref<QuickEditor>('conditions')
const quickCount = computed(() => activeFilters.value.length)
const quickLabel = computed(() => {
  const col = column.value
  const filter = activeFilters.value[0]
  if (!filter) {
    return ''
  }

  const mode = shortcut.value
  if (mode === 'choices') {
    const ids = filter.value

    if (ids.length > 1) {
      return ids.length
    }

    return choiceLabels.value.get(ids[0]) ?? col.filterLabelFormat?.({}, ids[0]) ?? ids[0]
  }
  if (mode === 'boolean') {
    return parseBool(filter.value) ? $t('general.yes') : $t('general.no')
  }
  if (mode === 'text') {
    return filter.value
  }
  if (mode === 'conditions') {
    return quickCount.value
  }

  const [min, max] = [lowerBound, quickUpperBound(col)].map(op => {
    const item = activeFilters.value.find(entry => entry.comparator === op)
    if (!item) {
      return undefined
    }

    const locale = currentLocaleCode.value
    if (mode === 'range') {
      return quickNumberLabel(col, Number(item.value), locale, quickNumberOptions(col, currentLocale.value))
    }
    if (mode === 'time') {
      return item.value
    }

    const date = quickDate(item.value, op === ComparatorEnum.LESS_THAN)

    return date?.toLocaleString(locale, col.dataType.startsWith('yearMonth')
      ? { month: 'short', year: 'numeric' }
      : { dateStyle: 'medium' })
  })

  if (!isNil(min) && !isNil(max)) {
    return min === max ? min : `${min} – ${max}`
  }

  return !isNil(min) ? `≥ ${min}` : `≤ ${max}`
})

const isTooltipAccessible = computed(() => {
  const col = column.value

  return !isMenuOpen.value && (col.filterDbQuery.length || col.sort)
})

// Sorted or filtered columns are tinted; primary on a primary tint is too dark to read in dark mode, hence the ink
// (no padding: an icon-only Btn has `px-0`, and a second padding class would win by stylesheet order alone)
const btnClass = [
  'rounded-md text-subtle hover:bg-hover hover:text-ink data-[open]:bg-hover data-[open]:text-ink',
  'data-[filtered]:bg-primary/10 data-[filtered]:text-primary-ink data-[sorted]:bg-primary/10 data-[sorted]:text-primary-ink',
  'dark:data-[filtered]:bg-primary/30 dark:data-[sorted]:bg-primary/30',
]

// The sort order only matters when more than one column is sorted
const isMultiSort = computed(() => {
  return internalColumns.value.filter(col => col.sort).length > 1
})

const dataTypeMeta = computed(() => getDataTypeMeta(column.value.dataType))

function handleClick(ev: MouseEvent) {
  const isShift = ev.shiftKey

  // When shift is not used, we simply open the menu
  if (props.quick || !isShift) {
    $hide({ all: true, type: 'menu' })
    editor.value = shortcut.value
    isMenuOpen.value = true

    return
  }

  // Otherwise (with shift) we quick-sort the column
  if (!column.value.sortable) {
    return
  }

  const currentSort = column.value.sort
  let newSort = column.value.sort

  if (currentSort === 'asc') {
    newSort = 'desc'
  } else if (currentSort === 'desc') {
    newSort = undefined
  } else {
    newSort = 'asc'
  }

  tableSetColumnSort(internalColumns.value, column.value, newSort)
}

function handleMenuBeforeShow() {
  if (editor.value === 'conditions') {
    columnCopy.value = klona(column.value)
  }
}

function handleMenuBeforeHide() {
  if (editor.value !== 'conditions') {
    return
  }

  // An edit still waiting for its debounce is applied now, so the closed menu keeps no pending change
  if (timeout !== undefined) {
    clearTimeout(timeout)
    timeout = undefined
    syncFilters()
  }

  column.value.filters = pruneEmptyFilters(column.value.filters)
}

// A closed menu keeps only the filters that filter: a value cleared just before closing reaches the
// copy after the menu closed, and must not bring its empty filter back
function pruneEmptyFilters(filters: TableColumn['filters']) {
  return filters.filter(filter => {
    const isNonValueComparator = NON_VALUE_COMPARATORS
      .includes(filter.comparator)

    const isEmptyValue = isNil(filter.value)
    const isEmptyArray = Array.isArray(filter.value) && !filter.value.length

    return (
      (!isEmptyValue && !isEmptyArray)
      || isNonValueComparator
      || filter.nonInteractive
    )
  })
}

// // Debouncing
let timeout: ReturnType<typeof setTimeout> | undefined
onScopeDispose(() => clearTimeout(timeout))

function modifyFnc(filter: ITableFilterItem, debounceMs?: number) {
  const _debounceMs = debounceMs ?? filterValueChangeDebounce({ column: column.value, filter })
  debouncedSync(_debounceMs)
}

function removeFnc() {
  debouncedSync(0)
}

function debouncedSync(ms: number) {
  clearTimeout(timeout)
  timeout = undefined

  timeout = setTimeout(() => {
    timeout = undefined
    syncFilters()
  }, ms)
}

function syncFilters() {
  const filters = columnCopy.value.filters.map(f => new FilterItem(f))

  column.value.filters = isMenuOpen.value ? filters : pruneEmptyFilters(filters)
}

onKeyStroke('Enter', ev => {
  const isCtrlKey = ev.ctrlKey || ev.metaKey

  if (isCtrlKey && isFocusedWithin.value) {
    ev.stopPropagation()
    ev.preventDefault()

    $hide({ all: true, type: 'menu' })
  }
})
</script>

<template>
  <MenuProxy
    v-model="isMenuOpen"
    manual
    :ui="{
      base: quick && editor !== 'conditions' ? 'h-auto max-h-2/3 w-76 pointer-coarse:w-82' : 'h-auto max-h-2/3 w-82',
      content: 'gap-0 p-0',
    }"
    :no-arrow="false"
    no-transition
    dense
    @before-show="handleMenuBeforeShow"
    @before-hide="handleMenuBeforeHide"
  >
    <template #trigger="{ props: triggerProps }">
      <Btn
        v-if="quick"
        v-bind="triggerProps"
        data-slot="quick-filter"
        :data-filter-field="column.field"
        :title="quickCount ? String(quickLabel) : undefined"
        :data-state="quickCount ? 'active' : 'idle'"
        :ui="{ base: classes.quickFilter }"
        size="xm"
        no-uppercase
        no-dim
        @click="handleClick"
      >
        <span
          v-if="!quickCount"
          aria-hidden="true"
          class="i-lucide:circle-plus size-3.5 shrink-0 text-subtle"
        />
        <span class="truncate">{{ column._label }}</span>
        <span
          v-if="quickCount"
          data-slot="quick-filter-count"
          :class="classes.quickFilterCount"
        >{{ quickLabel }}</span>
      </Btn>
      <Btn
        v-else
        ref="filterBtnEl"
        class="filter-btn"
        size="xs"
        no-dim
        :class="btnClass"
        :data-filtered="!!column.filterDbQuery.length || undefined"
        :data-sorted="!!column.sort || undefined"
        :data-open="isMenuOpen || undefined"
        :aria-label="$t('table.columnOptions', { column: column._label })"
        v-bind="triggerProps"
        @click="handleClick"
      >
        <!-- Icon -->
        <template #icon>
          <div class="filter-btn__icons flex items-center gap-0.5">
            <!-- Sort direction -->
            <div
              v-if="column.sort"
              class="filter-btn__sort flex items-center"
              data-cy="sort-outline"
            >
              <div
                class="icon size-3.5 shrink-0"
                :class="column.sort === 'asc' ? 'i-lucide:arrow-up' : 'i-lucide:arrow-down'"
              />

              <span
                v-if="isMultiSort"
                class="filter-btn__sort-order text-[10px] leading-none font-semibold tabular-nums"
              >
                {{ column.sortOrder }}
              </span>
            </div>

            <!-- Filter -->
            <div
              v-if="column.filterable || column.filterDbQuery.length"
              class="icon i-lucide:list-filter size-3.5 shrink-0"
            />

            <!-- Idle -->
            <div
              v-if="!column.filterable && !column.sort && !column.filterDbQuery.length"
              class="icon i-lucide:chevron-down size-3.5 shrink-0"
            />
          </div>
        </template>

        <!-- Tooltip -->
        <TableHeaderFilterBtnTooltip
          v-if="isTooltipAccessible"
          :column
          :reference-target="filterBtnEl"
        />
      </Btn>
    </template>

    <!-- Column header -->
    <header
      class="sticky top-0 z-1 flex shrink-0 items-center gap-2 border-b border-line-soft bg-elevated"
      :class="quick ? 'px-2.5 py-1.5' : 'px-3 py-2'"
    >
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
        {{ column._label }}
      </span>
      <Btn
        v-if="column.filterable && features?.includes('quickFilters')"
        size="xs"
        no-uppercase
        data-slot="pin-filter"
        :icon="pinned ? 'i-lucide:pin-off' : 'i-lucide:pin'"
        :label="pinned ? $t('table.unpinFilter') : $t('table.pinFilter')"
        @click="togglePin"
      />
    </header>

    <TableHeaderColumnSorting
      v-if="!quick && column.sortable"
      :column
      :class="{ 'border-b border-line-soft': column.filterable || column.filterDbQuery?.length }"
    />

    <TableQuickFilterRange
      v-if="editor === 'range'"
      :column
      @close="isMenuOpen = false"
    />

    <TableQuickFilterChoices
      v-else-if="editor === 'choices'"
      :column
      :filter="activeFilters[0]"
      @labels="choiceLabels = $event"
    />

    <TableQuickFilterPeriod
      v-else-if="editor === 'date' || editor === 'time'"
      :column
      @close="isMenuOpen = false"
    />

    <TableQuickFilterSimple
      v-else-if="editor === 'boolean' || editor === 'text'"
      :column
      :filter="activeFilters[0]"
      @close="isMenuOpen = false"
    />

    <div
      v-else-if="column.filterable"
      ref="filteringEl"
      class="contents"
    >
      <TableHeaderColumnFiltering
        :column="columnCopy"
        :modify-fnc
        :remove-fnc
      />
    </div>

    <Banner
      v-else-if="column.filterDbQuery?.length"
      :label="$t('table.filteredManually')"
      outlined
      variant="info"
      icon-center
      class="m-3"
    />
    <component
      :is="tableSlots['column-menu']"
      v-if="!quick && isMenuOpen && tableSlots?.['column-menu']"
      :column
    />
  </MenuProxy>
</template>
