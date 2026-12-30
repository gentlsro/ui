<script setup lang="ts" generic="T extends IItem = IItem">
// Utils

// Types
import type { ITableGroupLevel } from './types/table-group.type'
import type { ITableProps } from './types/table-props.type'
import type { ITableEmits } from './types/table-emits.type'
import type {
  ITableCellSlotProps,
  ITableGroupLabelSlotProps,
  ITableRowActionsSlotProps,
  ITableRowDetailErrorSlotProps,
  ITableRowDetailLoadingSlotProps,
  ITableRowDetailSlotProps,
  ITableRowInsideSlotProps,
} from './types/table-slots.type'

// Provide / Inject
import { tableMeasurementsKey, tableSlotsKey } from './provide/table.provide'

// Functions
import { tableInitialize } from './functions/table-initialize'
import { useTableAnnounce } from './composables/useTableAnnounce'
import { tableGetStorageOwner } from './functions/table-get-storage-owner'
import { tableGetExposed } from './functions/table-get-exposed'

// Constants
import { TABLE_EXPORTS_DEFAULT } from './constants/table-exports-default.constant'

// Stores
import { useTableStore } from './stores/table.store'
import { useRenderTemporaryTableCell } from './composables/useRenderTemporaryTableCell'
import TableMeasurement from './TableMeasurement.vue'

const props = withDefaults(defineProps<ITableProps<T>>(), {
  ...getComponentProps('table'),
})

const emits = defineEmits<ITableEmits<T>>()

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

  return typeof editable === 'object' && editable.mode === 'row' && editable.view !== 'card'
}

provideLocal(tableSlotsKey, slots)

// Init
const storageOwner = tableGetStorageOwner()
const storageKey = computed(() => props.storageKey === undefined ? storageOwner ?? null : props.storageKey)

const mergedProps = computed(() => {
  const merged = getComponentMergedProps('table', props)

  // Pages are what `loadData` answers: rows given as they are show all at once
  return merged.loadData?.fnc ? merged : { ...merged, paginationConfig: { ...merged.paginationConfig, enabled: false } }
})

// Layout
const quickFilters = defineModel<readonly string[]>('quickFilters')
const search = defineModel<string>('search', { default: '' })
const rows = defineModel<T[]>('rows', { default: () => [] })
const queryBuilder = defineModel<IQueryBuilderRow[]>('queryBuilder', { default: () => [] })
const selection = defineModel<ITableProps<T>['selection']>('selection')
const isLoading = defineModel<boolean>('isLoading', { default: false })
const expandedKeys = defineModel<Array<string | number>>('expandedKeys', { default: () => [] })
const groupBy = defineModel<ITableGroupLevel[]>('groupBy', { default: () => [] })
const collapsedGroups = defineModel<string[]>('collapsedGroups', { default: () => [] })

// Stores
const store = useTableStore({
  tableProps: { ...props, ...mergedProps.value },
  storageKey,
  quickFilters,
  hasRowDetail: !!slots['row-detail'],
  tableId: useId(),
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
  modifiers,
  queryBuilderProps,
  columnSelectionDialogProps,
  columnSelectionDrawerProps,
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
  separator: separatorStore,
  rowClassFnc,
  rowStyleFnc,
  classes,
  rowEditConfig,
  displayTimeZone,
  isServerGrouped,
  bodyItems,
} = store

// Set emits
storeEmits.value = {
  rowClick: (payload: { ev?: MouseEvent, row: any }) => emits('click:row', payload),
  columnResize: (payload: { column: TableColumn<any>, columns: TableColumn<any>[], width: number }) => emits('resize:column', payload),
  columnSelect: (payload: { columns: TableColumn<any>[] }) => emits('select:columns', payload),
}

// Sync refs with store
const loadDataRef = computed(() => mergedProps.value.loadData)
const modifiersRef = computed(() => mergedProps.value.modifiers)
const queryBuilderPropsRef = computed(() => mergedProps.value.queryBuilderProps)
const columnSelectionDialogPropsRef = computed(() => mergedProps.value.columnSelectionDialogProps)
const columnSelectionDrawerPropsRef = computed(() => mergedProps.value.columnSelectionDrawerProps)
const selectionConfigRef = computed(() => mergedProps.value.selectionConfig)
const autofitConfigRef = computed(() => mergedProps.value.autoFit)

syncRefs(toRef(props, 'rowKey'), rowKey)
syncRefs(toRef(props, 'columns', []), propsColumns)
syncRefs(toRef(props, 'emptyValue'), emptyValue)
syncRefs(loadDataRef, loadData)
syncRefs(modifiersRef, modifiers, { immediate: false })
syncRefs(toRef(props, 'exportData', TABLE_EXPORTS_DEFAULT), exportData)
syncRefs(queryBuilderPropsRef, queryBuilderProps)
syncRefs(columnSelectionDialogPropsRef, columnSelectionDialogProps)
syncRefs(columnSelectionDrawerPropsRef, columnSelectionDrawerProps)
syncRefs(toRef(props, 'allowComparatorsOfSameType'), allowComparatorsOfSameType)
syncRef(rows, rowsStore, { direction: 'both' })
syncRefs(toRef(props, 'minimumColumnWidth'), minimumColumnWidth)
syncRefs(autofitConfigRef, autofitConfig)

// The store may already have restored a page size. Only a change to that
// setting should replace it, even when the parent rebuilds its options.
for (const key of ['enabled', 'pageSize', 'options'] as const) {
  syncRefs(
    () => mergedProps.value.paginationConfig?.[key],
    toRef(paginationConfig.value, key),
    { immediate: false },
  )
}

syncRef(queryBuilder, queryBuilderStore, { direction: 'both', immediate: false, deep: true })
// The store may already hold a search restored from the URL or a schema, which the
// model (the parent's value or its default) must not overwrite, in the server HTML too
syncRef(search, searchStore, { direction: 'both', immediate: false })

if (searchStore.value !== search.value) {
  search.value = searchStore.value
}
syncRefs(toRef(props, 'features'), features)
syncRef(selection, selectionStore, { direction: 'both' })
syncRef(expandedKeys, store.expandedKeys, { direction: 'both' })
syncRefs(toRef(props, 'rowDetailConfig'), store.rowDetailConfig)
syncRef(groupBy, store.groupBy, { direction: 'both' })
syncRef(collapsedGroups, store.collapsedGroups, { direction: 'both' })
syncRefs(toRef(props, 'groupConfig'), store.groupConfig)
syncRefs(selectionConfigRef, selectionConfig)
syncRefs(toRef(props, 'splitRows', []), splitRowsConfig)
syncRefs(toRef(props, 'breakpoint', 0), breakpoint)
syncRefs(toRef(props, 'rowsLimit'), rowsLimit)
syncRef(isLoading, isDataLoading, { direction: 'both' })
syncRefs(toRef(props, 'rowClickable'), rowClickable)
syncRefs(toRef(props, 'rowEdit'), rowEditConfig)
syncRefs(toRef(() => mergedProps.value.initialSchemaConfig), initialSchemaConfig)
syncRefs(toRef(() => mergedProps.value.ui), uiConfig, { immediate: false })
syncRefs(toRef(props, 'separator'), separatorStore)
syncRefs(toRef(props, 'rowClass'), rowClassFnc)
syncRefs(toRef(props, 'rowStyle'), rowStyleFnc)

// Grid semantics: a replaced `row` or `header` slot renders its own markup, without roles
watchEffect(() => {
  store.hasCustomRows.value = !!(slots.row || slots.header)
  store.hasHeaderRow.value = !props.noHeader
  store.hasRowActionsColumn.value = hasRowActions()
  store.isEditable.value = !!props.editable
})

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

  return !!quickFilters.value?.length || TOP_FEATURES.some(feature => props.features?.includes(feature))
})

const hasToolbar = computed(() => {
  const TOOLBAR_FEATURES = [
    'selection',
    'sorting',
    'autofit',
    'columnSelection',
    'layouts',
    'grouping',
  ] as TableFeature[]

  return TOOLBAR_FEATURES.some(feature => props.features?.includes(feature))
})

const measurements = useRenderTemporaryTableCell()
const { requests: measurementRequests } = measurements
provideLocal(tableMeasurementsKey, measurements)

tableInitialize()
useTableAnnounce()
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
    data-slot="table"
    :class="classes.base"
    :data-separator="separator"
    :data-bordered="bordered || undefined"
    :data-custom-row-actions="!!slots['row-actions'] || undefined"
    :data-scroll-left="!store.scrollArrivedState.left || undefined"
    :data-scroll-right="!store.scrollArrivedState.right || undefined"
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
        :quick-filters
        :query-builder-props="mergedProps.queryBuilderProps"
        :features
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

    <div
      v-if="store.rowSaveError.value"
      data-slot="edit-error"
      class="flex shrink-0 items-center gap-2 border-b border-danger/30 bg-danger/10 px-3 py-1.5 text-sm text-danger-ink"
      role="alert"
    >
      <span class="grow wrap-break-word">{{ store.rowSaveError.value }}</span>
      <Btn
        v-if="store.blockedEdit.value && store.cellEditMode.value === 'cell'"
        size="xs"
        :label="$t('general.cancel')"
        :disabled="store.isSavingRow.value"
        @click="store.cancelCellEdit()"
      />
    </div>

    <div
      v-if="store.missingEditRow.value"
      data-slot="edit-error"
      class="flex shrink-0 items-center gap-2 border-b border-line px-3 py-1 text-sm"
      role="status"
    >
      <span class="grow">{{ $t('table.hiddenDraft') }}</span>
      <Btn
        size="xs"
        :label="$t('general.cancel')"
        :disabled="store.isSavingRow.value"
        @click="store.cancelCellEdit()"
      />
    </div>

    <div
      v-for="(draft, index) in store.failedCellSaves.value"
      :key="index"
      data-slot="edit-error"
      class="flex shrink-0 items-center gap-2 border-b border-danger/30 bg-danger/10 px-3 py-1 text-sm text-danger-ink"
      role="alert"
    >
      <span class="grow wrap-break-word">{{ draft.column._label }} (#{{ draft.key }}) · {{ draft.error }}</span>
      <Btn
        size="xs"
        :label="$t('general.edit')"
        :disabled="store.isEditingCell.value || !store.getDraftRow(draft)"
        @click="store.restoreCellDraft(draft)"
      />
      <Btn
        size="xs"
        :label="$t('general.cancel')"
        @click="store.discardCellDraft(draft)"
      />
    </div>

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
      >
        <template
          v-if="slots['selection-menu']"
          #selection-menu="selectionMenuProps"
        >
          <slot
            name="selection-menu"
            v-bind="selectionMenuProps"
          />
        </template>
      </TableToolbar>
    </slot>

    <!-- Header, rows and totals: a `table` in the row view, a `grid` when editable or selectable -->
    <div
      data-slot="grid"
      class="table-grid"
      :class="classes.grid"
      :role="store.hasTableRoles.value ? (store.isGrid.value ? (store.isGrouped.value ? 'treegrid' : 'grid') : 'table') : undefined"
      :aria-rowcount="store.hasTableRoles.value ? store.gridRowCount.value : undefined"
      :aria-colcount="store.hasTableRoles.value ? store.gridColCount.value : undefined"
      :aria-multiselectable="store.isGrid.value && selectionConfig?.enabled && selectionConfig?.multi || undefined"
      :aria-busy="store.hasTableRoles.value && (isDataLoading || store.isSavingRow.value || store.hasPendingSaves.value) || undefined"
    >
      <!-- Header -->
      <slot
        name="header"
        :ui="mergedProps.ui"
        :custom-data
      >
        <TableHeader
          v-if="!noHeader"
          :freeze
          :has-row-actions="hasRowActions()"
        />
      </slot>

      <!-- A zero-height anchor follows custom and wrapping headers without displacing rows. -->
      <div
        class="relative h-0 shrink-0"
        :class="{ 'mx-3': bordered }"
        aria-hidden="true"
      >
        <TableProgress />
      </div>

      <!-- Content -->
      <TableContent
        v-if="(rows?.length || (isServerGrouped && bodyItems.length)) && !isMetaLoading"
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
            v-bind="actions as ITableRowActionsSlotProps<T>"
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
            v-bind="cellProps as ITableCellSlotProps<T>"
          />
        </template>

        <!-- Group label slot -->
        <template
          v-if="$slots['group-label']"
          #group-label="labelProps"
        >
          <slot
            name="group-label"
            v-bind="labelProps as ITableGroupLabelSlotProps<T>"
          />
        </template>

        <!-- Row slot -->
        <template
          v-if="$slots.row"
          #row="{ row, index }"
        >
          <slot
            name="row"
            :row="row as T"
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
            v-bind="rowInsideProps as ITableRowInsideSlotProps<T>"
            :custom-data
          />
        </template>

        <!-- Row detail slots -->
        <template
          v-if="$slots['row-detail']"
          #row-detail="detailProps"
        >
          <slot
            name="row-detail"
            v-bind="detailProps as ITableRowDetailSlotProps<T>"
          />
        </template>

        <template
          v-if="$slots['row-detail-loading']"
          #row-detail-loading="detailProps"
        >
          <slot
            name="row-detail-loading"
            v-bind="detailProps as ITableRowDetailLoadingSlotProps<T>"
          />
        </template>

        <template
          v-if="$slots['row-detail-error']"
          #row-detail-error="detailProps"
        >
          <slot
            name="row-detail-error"
            v-bind="detailProps as ITableRowDetailErrorSlotProps<T>"
          />
        </template>
      </TableContent>

      <!-- Initial load: skeleton rows under the header once the columns are known, else the overlay below -->
      <LazyTableSkeleton
        v-else-if="isInitialLoad && hasSkeleton"
        aria-hidden="true"
      />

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
        />
      </slot>
    </div>

    <!-- Copy button of the hovered cell -->
    <TableCopyBtn v-if="showCopyBtn" />

    <!-- Bottom -->
    <slot name="bottom">
      <TableBottom>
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
          v-bind="cellProps as ITableCellSlotProps<T>"
        />
      </template>
    </TableMeasurement>

    <!-- Default slot to be used for custom content (most likely absolutely positioned) -->
    <slot />
  </div>
</template>

<style scoped>
[data-slot='table'] {
  --table-default-row-actions-width: 3.75rem;
}

[data-slot='table'][data-custom-row-actions] {
  --table-default-row-actions-width: 5.25rem;
}

/* Bordered tables frame the header, rows and totals as one rounded block */
[data-bordered]
  > .table-grid
  > :deep(:is(.table-header, .table-content, .table-skeleton, .table-empty, .table-totals)) {
  margin-inline: 0.75rem;
  border-inline: 1px solid color-mix(in srgb, var(--color-line) 60%, transparent);
}

[data-bordered] > .table-grid > :deep(.table-header) {
  border-top: 1px solid color-mix(in srgb, var(--color-line) 60%, transparent);
  border-top-left-radius: 0.5rem;
  border-top-right-radius: 0.5rem;
}

/* Whichever block comes last closes the frame */
[data-bordered]
  > .table-grid
  > :deep(:is(.table-content, .table-skeleton, .table-empty, .table-totals):not(:has(+ .table-totals))) {
  margin-bottom: 0.5rem;
  border-bottom: 1px solid color-mix(in srgb, var(--color-line) 60%, transparent);
  border-bottom-left-radius: 0.5rem;
  border-bottom-right-radius: 0.5rem;
}

[data-bordered] > :deep(.table-bottom) {
  border-top-width: 0;
}
</style>
