<script setup lang="ts">
import { klona } from 'klona/full'

// Types
import type { ITableFilterItem } from '../types/table-filter-item.type'
import type { QuickEditor } from '../functions/table-quick-filter'

// Models
import type { TableColumn } from '../models/table-column.model'

// Functions
import { getDataTypeMeta } from '../../../functions/data-type-meta'
import { tableFilterValueChangeDebounce } from '../functions/table-filter-value-change-debounce'

// Store
import { tableSlotsKey } from '../provide/table.provide'
import { useTableStore } from '../stores/table.store'

type IProps = {
  column: TableColumn
  quick?: boolean
  editor: QuickEditor

  /** The filter button, which opens the menu and which the menu is positioned against */
  target?: HTMLElement | null
}

// The sorting and filters of a column's TableHeaderFilterBtn, in one chunk loaded on the first opening
const props = defineProps<IProps>()

defineEmits<{
  (e: 'labels', labels: Map<string | number, string>): void
}>()

// Constants
const NON_VALUE_COMPARATORS = getNonValueComparators()

// Store
const { modifiers, features, quickFilters } = useTableStore()
const { filterValueChangeDebounce = tableFilterValueChangeDebounce } = modifiers.value ?? {}

// Layout
const menuEl = useTemplateRef('menuEl')
const filteringEl = useTemplateRef<HTMLElement>('filteringEl')
const column = toRef(props, 'column')
const columnCopy = ref(klona(column.value))
const isMenuOpen = ref(false)
const tableSlots = injectLocal(tableSlotsKey)
const { focused: isFocusedWithin } = useFocusWithin(filteringEl)

const activeFilters = computed(() => column.value.filterDbQuery.filter(filter => !filter.nonInteractive))

const pinned = computed(() => quickFilters.value?.includes(column.value.field))

function togglePin() {
  if (props.quick) {
    isMenuOpen.value = false
  }

  const fields = quickFilters.value ?? []
  const field = column.value.field
  quickFilters.value = pinned.value ? fields.filter(key => key !== field) : [...fields, field]
}

const dataTypeMeta = computed(() => getDataTypeMeta(column.value.dataType))

function handleMenuBeforeShow() {
  if (props.editor === 'conditions') {
    columnCopy.value = klona(column.value)
  }
}

function handleMenuBeforeHide() {
  if (props.editor !== 'conditions') {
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

defineExpose({
  isOpen: isMenuOpen,
  show: () => menuEl.value?.show(),
  hide: (force?: boolean) => menuEl.value?.hide(force),
})
</script>

<template>
  <MenuProxy
    ref="menuEl"
    v-model="isMenuOpen"
    manual
    :target
    :reference-target="target"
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
      @labels="$emit('labels', $event)"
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
