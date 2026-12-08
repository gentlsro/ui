<script setup lang="ts" vapor>
// Utils
import { isObject } from 'lodash-es'

// Types
import type { ITableProps } from './types/table-props.type'
import type { ITableEmits } from './types/table-emits.type'

// Provide / Inject
import { tableMeasurementsKey, tableSlotsKey } from './provide/table.provide'

// Functions
import { tableInitialize } from './functions/table-initialize'
import { tableGetStorageOwner } from './functions/table-get-storage-owner'
import { tableGetExposed } from './functions/table-get-exposed'

// Constants
import { TABLE_DEFAULT_PROPS } from './constants/table-default-props.constant'
import { TABLE_EXPORTS_DEFAULT } from './constants/table-exports-default.constant'

// Stores
import { useTableStore } from './stores/table.store'
import { useRenderTemporaryTableCell } from './composables/useRenderTemporaryTableCell'
import TableMeasurement from './TableMeasurement.vue'

const props = withDefaults(defineProps<ITableProps>(), {
  ...getComponentProps('table'),
})

const emits = defineEmits<ITableEmits>()

const slots = useSlots()

function hasRowActions() {
  if (store.isCardView.value) {
    return false
  }

  if (slots['row-actions']) {
    return true
  }

  if (store.isEditingCell.value) {
    return store.cellEditMode.value === 'row'
  }

  const editable = props.editable

  return isObject(editable) && editable.mode === 'row' && editable.view !== 'card'
}

provideLocal(tableSlotsKey, slots)

// Init
const storageOwner = tableGetStorageOwner()
const storageKey = computed(() => props.storageKey === undefined ? storageOwner ?? null : props.storageKey)

const mergedProps = computed(() => {
  return getComponentMergedProps('table', props)
})

// Layout
const search = defineModel<string>('search', { default: '' })
const rows = defineModel<IItem[]>('rows', { default: () => [] })
const queryBuilder = defineModel<IQueryBuilderRow[]>('queryBuilder', { default: () => [] })
const selection = defineModel<ITableProps['selection']>('selection')
const isLoading = defineModel<boolean>('isLoading', { default: false })

const tableClass = computed(() => {
  return [
    mergedProps.value?.ui?.containerClass?.({
      defaults: TABLE_DEFAULT_PROPS.ui.containerClass(),
    }),
    `separator--${props.separator}`,
    {
      'is-bordered': props.bordered,
      'can-scroll-left': !store.scrollArrivedState.left,
      'can-scroll-right': !store.scrollArrivedState.right,
    },
  ]
})

// Stores
const store = useTableStore({
  tableProps: { ...props, ...mergedProps.value },
  storageKey,
})

const {
  headerEl,
  totalsEl,
  tableEl,
  rows: rowsStore,
  emptyValue,
  allowComparatorsOfSameType,
  minimumColumnWidth,
  autofitConfig,
  paginationConfig,
  features,
  selection: selectionStore,
  selectionConfig,
  rowKey,
  propsColumns,
  loadMetaData,
  modifiers,
  queryBuilderProps,
  columnSelectionDialogProps,
  queryBuilder: queryBuilderStore,
  search: searchStore,
  visibleColumns,
  isMetaLoading,
  splitRowsConfig,
  breakpoint,
  loadData,
  rowsLimit,
  customData,
  exportData,
  isInitialLoad,
  isDataLoading,
  emits: storeEmits,
  rowClickable,
  initialSchemaConfig,
  uiConfig,
  rowEditConfig,
  displayTimeZone,
} = store

// Set emits
storeEmits.value = {
  rowClick: (payload: { ev?: MouseEvent, row: any }) => emits('click:row', payload),
  columnResize: (payload: { column: TableColumn<any>, columns: TableColumn<any>[], width: number }) => emits('resize:column', payload),
  columnSelect: (payload: { columns: TableColumn<any>[] }) => emits('select:columns', payload),
}

// Sync refs with store
const loadDataRef = computed(() => mergedProps.value.loadData)
const loadMetaDataRef = computed(() => mergedProps.value.loadMetaData)
const modifiersRef = computed(() => mergedProps.value.modifiers)
const queryBuilderPropsRef = computed(() => mergedProps.value.queryBuilderProps)
const columnSelectionDialogPropsRef = computed(() => mergedProps.value.columnSelectionDialogProps)
const selectionConfigRef = computed(() => mergedProps.value.selectionConfig)
const autofitConfigRef = computed(() => mergedProps.value.autoFit)

syncRefs(toRef(props, 'rowKey'), rowKey)
syncRefs(toRef(props, 'columns', []), propsColumns)
syncRefs(toRef(props, 'emptyValue'), emptyValue)
syncRefs(loadMetaDataRef, loadMetaData)
syncRefs(loadDataRef, loadData)
syncRefs(modifiersRef, modifiers, { immediate: false })
syncRefs(toRef(props, 'exportData', TABLE_EXPORTS_DEFAULT), exportData)
syncRefs(queryBuilderPropsRef, queryBuilderProps)
syncRefs(columnSelectionDialogPropsRef, columnSelectionDialogProps)
syncRefs(toRef(props, 'allowComparatorsOfSameType'), allowComparatorsOfSameType)
syncRef(rows, rowsStore, { direction: 'both' })
syncRefs(toRef(props, 'minimumColumnWidth'), minimumColumnWidth)
syncRefs(autofitConfigRef, autofitConfig)
syncRefs(toRef(() => mergedProps.value.paginationConfig ?? {}), paginationConfig)
syncRef(queryBuilder, queryBuilderStore, { direction: 'both', immediate: false, deep: true })
// The store may already hold a search restored from the URL or a schema, which the
// model (the parent's value or its default) must not overwrite, in the server HTML too
syncRef(search, searchStore, { direction: 'both', immediate: false })

if (searchStore.value !== search.value) {
  search.value = searchStore.value
}
syncRefs(toRef(props, 'features'), features)
syncRef(selection, selectionStore, { direction: 'both' })
syncRefs(selectionConfigRef, selectionConfig)
syncRefs(toRef(props, 'splitRows', []), splitRowsConfig)
syncRefs(toRef(props, 'breakpoint', 0), breakpoint)
syncRefs(toRef(props, 'rowsLimit'), rowsLimit)
syncRef(isLoading, isDataLoading, { direction: 'both' })
syncRefs(toRef(props, 'rowClickable'), rowClickable)
syncRefs(toRef(props, 'rowEdit'), rowEditConfig)
syncRefs(toRef(() => mergedProps.value.initialSchemaConfig), initialSchemaConfig)
syncRefs(toRef(() => mergedProps.value.ui), uiConfig, { immediate: false })

// When columns or their resolved widths change, make sure to get their real widths
watch([visibleColumns, () => visibleColumns.value.map(store.getColumnWidth)], ([cols]) => {
  nextTick(() => {
    cols.forEach(col => col._width = col.getWidth(tableEl.value ?? document))

    // Idk, it just requires a second tick re-measure the scrollbars
    nextTick(() => {
      headerEl.value?.measure()
      totalsEl.value?.measure()
    })
  })
})

// Skeleton rows need the columns (and a header to align with); a card view or columns
// that come with the metadata fall back to the loading overlay. They start after mount:
// the server may already have the first page, and a skeleton the client hydrates in its
// place would mismatch the server's rows
const isMounted = ref(false)

const hasSkeleton = computed(() => {
  return isMounted.value
    && !props.noHeader
    && !store.isCardView.value
    && visibleColumns.value.some(col => !col.isHelperCol)
})

const hasTop = computed(() => {
  const TOP_FEATURES = [
    'queryBuilderDialog',
    'queryBuilder',
    'filterChips',
    'search',
    'export',
  ] as TableFeature[]

  return TOP_FEATURES.some(feature => props.features?.includes(feature))
})

const hasToolbar = computed(() => {
  const TOOLBAR_FEATURES = [
    'selection',
    'sorting',
    'autofit',
    'columnSelection',
    'layouts',
  ] as TableFeature[]

  return TOOLBAR_FEATURES.some(feature => props.features?.includes(feature))
})

const measurements = useRenderTemporaryTableCell()
const { requests: measurementRequests } = measurements
provideLocal(tableMeasurementsKey, measurements)

tableInitialize()
defineExpose(tableGetExposed())

// On mount, we get the column' real widths
onMounted(() => {
  isMounted.value = true

  nextTick(() => {
    visibleColumns.value.forEach(col => col._width = col.getWidth(tableEl.value ?? document))
  })
})
</script>

<template>
  <div
    ref="tableEl"
    :class="tableClass"
  >
    <!-- Top -->
    <slot
      name="top"
      :ui="mergedProps.ui"
      :query-builder-props="mergedProps.queryBuilderProps"
      :features
      :custom-data
    >
      <TableTop
        v-if="hasTop"
        v-model:search="searchStore"
        v-model:query-builder="queryBuilderStore"
        :query-builder-props="mergedProps.queryBuilderProps"
        :features
        :ui="mergedProps.ui"
      >
        <!-- Replaces the export button (e.g. an export of every matching row, not only the loaded ones) -->
        <template
          v-if="slots.export"
          #export
        >
          <slot name="export" />
        </template>

        <!-- After the export, at the end of the top row (e.g. a create button) -->
        <template
          v-if="slots['top-append']"
          #append
        >
          <slot name="top-append" />
        </template>
      </TableTop>
    </slot>

    <!-- Toolbar -->
    <slot
      name="toolbar"
      :ui="mergedProps.ui"
      :features
      :custom-data
    >
      <TableToolbar
        v-if="hasToolbar"
        :features
        :ui="mergedProps.ui"
      >
        <template #selection-menu="{ selection: selectionValue }">
          <slot
            name="selection-menu"
            :selection="selectionValue"
          />
        </template>
      </TableToolbar>
    </slot>

    <!-- Header -->
    <slot
      name="header"
      :ui="mergedProps.ui"
      :custom-data
    >
      <TableHeader
        v-if="!noHeader"
        :ui="mergedProps.ui"
        :freeze
        :has-row-actions="hasRowActions()"
      />
    </slot>

    <!-- Content -->
    <TableContent
      v-if="rows?.length && !isMetaLoading"
      :ui="mergedProps.ui"
      :editable
      :freeze
      :to
      :to-link-props="mergedProps.toLinkProps"
      :show-copy-btn
      :scroller-config="mergedProps.scrollerConfig"
    >
      <template
        v-if="$slots['row-actions']"
        #row-actions="actions"
      >
        <slot
          name="row-actions"
          v-bind="actions"
        />
      </template>

      <!-- Cell slots -->
      <template
        v-for="col in visibleColumns.filter(column => $slots[column.field])"
        :key="col.field"
        #[col.field]="cellProps"
      >
        <slot
          :name="col.field"
          v-bind="cellProps"
        />
      </template>

      <!-- Row slot -->
      <template
        v-if="$slots.row"
        #row="{ row, index }"
      >
        <slot
          name="row"
          :row
          :index
          :custom-data
        />
      </template>

      <!-- Row inside slot -->
      <template
        v-if="$slots['row-inside']"
        #row-inside="rowInsideProps"
      >
        <slot
          name="row-inside"
          v-bind="rowInsideProps"
          :custom-data
        />
      </template>
    </TableContent>

    <!-- Initial load: skeleton rows under the header once the columns are known, else the overlay below -->
    <TableSkeleton v-else-if="isInitialLoad && hasSkeleton" />

    <div
      v-else-if="isInitialLoad"
      class="grow"
    />

    <!-- Empty -->
    <slot
      v-else
      name="empty"
    >
      <TableEmpty />
    </slot>

    <!-- Totals -->
    <slot
      name="totals"
      :ui="mergedProps.ui"
    >
      <TableTotals
        :totals
        :has-row-actions="hasRowActions()"
        :ui="mergedProps.ui"
      />
    </slot>

    <!-- Bottom -->
    <slot name="bottom">
      <TableBottom :ui="mergedProps.ui">
        <!-- Replaces the row count, for tables whose rows are not a flat list (e.g. a tree) -->
        <template
          v-if="slots['total-rows']"
          #total-rows
        >
          <slot name="total-rows" />
        </template>

        <template #loading>
          <slot
            name="bottom-loading"
            :is-data-loading
            :is-meta-loading
          />
        </template>
      </TableBottom>
    </slot>

    <!-- Loading -->
    <TableLoading v-if="isInitialLoad && !hasSkeleton" />

    <TableMeasurement
      v-for="request in measurementRequests"
      :key="request.id"
      :request
      :custom-data
      :time-zone="displayTimeZone"
      @ready="element => measurements.setElement(request.id, element)"
    >
      <template
        v-if="request.kind === 'cell' && slots[request.col.field]"
        #default="cellProps"
      >
        <slot
          :name="request.col.field"
          v-bind="cellProps"
        />
      </template>
    </TableMeasurement>

    <!-- Default slot to be used for custom content (most likely absolutely positioned) -->
    <slot />
  </div>
</template>

<style scoped lang="scss">
// Bordered tables frame the header, rows and totals as one rounded block
.is-bordered {
  --table-frame-border: #e5e5e5;

  > :deep(.table-header),
  > :deep(.table-content),
  > :deep(.table-empty),
  > :deep(.table-totals) {
    @apply m-x-3 border-x-1 border-solid;

    border-color: var(--table-frame-border);
  }

  > :deep(.table-header) {
    @apply border-t-1 rounded-t-lg;
  }

  // Whichever block comes last closes the frame
  > :deep(:is(.table-content, .table-empty, .table-totals):not(:has(+ .table-totals))) {
    @apply border-b-1 rounded-b-lg m-b-2;
  }

  > :deep(.table-bottom) {
    @apply border-t-0;
  }
}

.dark .is-bordered {
  --table-frame-border: #262626;
}
</style>
