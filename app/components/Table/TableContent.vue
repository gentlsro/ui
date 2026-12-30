<script setup lang="ts">
// Types
import type { ITableProps } from './types/table-props.type'
import type { TableColumn } from './models/table-column.model'
import type { IVirtualScrollEvent } from '../VirtualScroller/types/virtual-scroll-event.type'

// Store
import { useTableStore } from './stores/table.store'
import { useTableCellNavigation } from './composables/useTableCellNavigation'
import { useTableSelectionRange } from './composables/useTableSelectionRange'

// Functions
import { preloadTableCellEditor } from './functions/table-cell-editor'

// Components
import VirtualScroller from '../VirtualScroller/VirtualScroller.vue'
import VirtualScrollerVertical from '../VirtualScroller/VirtualScrollerVertical.vue'

type IProps = Pick<ITableProps<any>, 'editable' | 'freeze' | 'to' | 'scrollerConfig' | 'showCopyBtn' | 'toLinkProps'>

const props = defineProps<IProps>()

// Components ~ loaded when a row first needs them
const TableRowDetail = defineAsyncComponent(() => import('./TableRowDetail.vue'))
const TableGroupRow = defineAsyncComponent(() => import('./TableGroupRow.vue'))
const TableGroupMoreRow = defineAsyncComponent(() => import('./TableGroupMoreRow.vue'))
const scrollerConfig = toRef(props, 'scrollerConfig')

type SlotProps = {
  row: any
  index: number
  columns: TableColumn[]
  style: any
}

// Constants
const FETCH_MORE_THRESHOLD = 10

// Store
const tableStore = useTableStore()
const {
  rowKey,
  bodyItems,
  getItemGroup,
  tableEl,
  virtualScrollEl,
  visibleColumns,
  isCardView,
  isGrouped,
  groupConfig,
  isServerGrouped,
  getItemMore,
  hasTableRoles,
  cellEdit,
  hasMore,
  isFetchMore,
  paginationConfig,
  isDataLoading,
  loadData,
  classes,
  hasRowDetail,
  expandedKeys,
  detailConfig,
  isRowExpanded,
  canExpandRow,
  getColumnWidth,
  hasRowActionsColumn,
} = tableStore

// Row detail: an open row's detail row follows it in the same virtual line (`keepMounted` keeps a closed one, hidden)
const keptDetailKeys = ref(new Set<string>())

watch(expandedKeys, keys => {
  if (detailConfig.value.keepMounted) {
    keptDetailKeys.value = new Set([...keptDetailKeys.value, ...keys.map(String)])
  }
}, { immediate: true })

function getDetailState(row: IItem) {
  if (!hasRowDetail.value || isCardView.value) {
    return
  }

  if (isRowExpanded(row)) {
    return 'open'
  }

  const isKept = detailConfig.value.keepMounted && keptDetailKeys.value.has(String(get(row, rowKey.value)))

  return isKept && canExpandRow(row) ? 'hidden' : undefined
}

// Layout
const SCROLLER_COMPONENTS = {
  VirtualScroller,
  VirtualScrollerVertical,
} as const

const virtualScrollComponent = computed(() => {
  const component = scrollerConfig.value?.scrollerComponent

  if (!component) {
    return VirtualScroller
  }

  if (typeof component === 'string') {
    return SCROLLER_COMPONENTS[component as keyof typeof SCROLLER_COMPONENTS] ?? component
  }

  return component
})

const scrollerProps = computed(() => {
  const config = scrollerConfig.value

  if (!config) {
    return undefined
  }

  const { scrollerComponent: _, ...rest } = config

  return rest
})

// With row detail, a line wraps its detail row under the row; the detail cell is as wide as the visible body. The lines
// are as wide as their columns, so that it stays in view (`sticky`) however far they scroll
const scrollerUi = computed(() => {
  const ui = scrollerProps.value?.ui as Record<string, string | undefined> | undefined

  return hasRowDetail.value
    ? {
        ...ui,
        row: [ui?.row, 'flex-wrap'].filter(Boolean).join(' '),
        content: [ui?.content, !isCardView.value && 'min-w-(--table-columns-width)'].filter(Boolean).join(' '),
      }
    : ui
})

// While grouped (row view), the group rows of the lines at the top stay pinned above them, one per level
const groupStickyIndices = computed(() => {
  if (!isGrouped.value || isCardView.value || groupConfig.value?.sticky === false) {
    return undefined
  }

  return bodyItems.value.flatMap((item, index) => getItemGroup(item) ? [index] : [])
})

function getGroupStickyLevel(index: number) {
  return getItemGroup(bodyItems.value[index])?.level ?? 1
}

const columnsWidth = computed(() => {
  const widths = visibleColumns.value.map(getColumnWidth)

  if (hasRowActionsColumn.value) {
    widths.push('var(--table-row-actions-width, var(--table-default-row-actions-width))')
  }

  return `calc(${widths.join(' + ') || '0px'})`
})

const { width: viewportWidth } = useElementSize(() => virtualScrollEl.value?.element as HTMLElement | undefined)

async function handleVirtualScroll(ev: IVirtualScrollEvent) {
  // Grouped on the server, the groups load their own rows (no infinite scroll)
  if (isServerGrouped.value) {
    return
  }

  const { visibleEndItem } = ev
  const isFetchMore = bodyItems.value.length - visibleEndItem.index - 1 < FETCH_MORE_THRESHOLD
  let shouldFetchMore = true

  if (loadData.value?.onVirtualScroll) {
    const virtualScrollResult = await loadData.value.onVirtualScroll({
      ev,
      isFetchMore,
      getStore: () => tableStore,
    })

    if (virtualScrollResult === false) {
      shouldFetchMore = false
    }
  }

  if (
    isFetchMore
    && hasMore.value
    && shouldFetchMore
    && !paginationConfig.value?.enabled
    && !isDataLoading.value
  ) {
    tableStore.fetchAndSetData({ isFetchMore: true })
  }
}

/**
 * Watch for cell edits and update the row height.
 */
watch(cellEdit, (current, previous) => {
  const keys = new Set([...current, ...previous].map(edit => String(edit.row[rowKey.value])))
  const affectedRows = new Set<HTMLElement>()

  for (const cell of tableEl.value?.querySelectorAll<HTMLElement>('[data-field][data-key]') ?? []) {
    if (keys.has(cell.dataset.key!)) {
      const row = cell.closest<HTMLElement>('.content-row')
      if (row) {
        affectedRows.add(row)
      }
    }
  }

  for (const row of affectedRows) {
    virtualScrollEl.value?.updateRowHeight(row)
  }
}, { flush: 'post' })

onMounted(() => {
  watch(() => props.editable, editable => editable && preloadTableCellEditor(), { immediate: true })
})

useTableCellNavigation(tableStore, toRef(props, 'editable'))
useTableSelectionRange(tableStore)
</script>

<template>
  <Component
    :is="virtualScrollComponent"
    ref="virtualScrollEl"
    v-bind="scrollerProps"
    :ui="scrollerUi"
    :style="hasRowDetail || isServerGrouped
      ? { '--table-viewport-width': `${viewportWidth}px`, '--table-columns-width': hasRowDetail ? columnsWidth : undefined }
      : undefined"
    :rows="bodyItems"
    :sticky-indices="groupStickyIndices"
    :sticky-level="getGroupStickyLevel"
    :columns="isCardView ? undefined : visibleColumns"
    data-slot="content"
    :role="hasTableRoles ? 'rowgroup' : undefined"
    class="table-content"
    :class="classes.content"
    :row-key
    :fetch-more="isFetchMore"
    @virtual-scroll="handleVirtualScroll"
  >
    <template #default="slotProps: SlotProps">
      <!-- Group row -->
      <TableGroupRow
        v-if="getItemGroup(slotProps.row)"
        :group="getItemGroup(slotProps.row)!"
        :index="slotProps.index"
        :style="slotProps.style"
      >
        <template
          v-if="$slots['group-label']"
          #label="labelProps"
        >
          <slot
            name="group-label"
            v-bind="labelProps"
          />
        </template>
      </TableGroupRow>

      <!-- Server grouping: loading, Retry or Load more under an open group -->
      <TableGroupMoreRow
        v-else-if="getItemMore(slotProps.row)"
        :line="getItemMore(slotProps.row)!"
        :index="slotProps.index"
        :style="slotProps.style"
      />

      <slot
        v-else
        name="row"
        :row="slotProps.row"
        :index="slotProps.index"
        :columns="slotProps.columns ?? visibleColumns"
      >
        <TableRow
          :row="slotProps.row"
          :index="slotProps.index"
          :editable
          :freeze
          :to
          :show-copy-btn
          :to-link-props
          :visible-columns="slotProps.columns ?? visibleColumns"
          :style="slotProps.style"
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

          <!-- Field slots -->
          <template
            v-for="col in (slotProps.columns ?? visibleColumns).filter(column => $slots[column.field])"
            :key="col.field"
            #[col.field]="cellProps"
          >
            <slot
              :name="col.field"
              v-bind="cellProps"
            />
          </template>

          <!-- Row inside slot -->
          <template
            v-if="$slots['row-inside']"
            #inner="rowInsideProps"
          >
            <slot
              name="row-inside"
              v-bind="rowInsideProps"
            />
          </template>

          <!-- Card view: the detail inside the card -->
          <template
            v-if="isCardView && $slots['row-detail']"
            #row-detail="detailProps"
          >
            <slot
              name="row-detail"
              v-bind="detailProps"
            />
          </template>

          <template
            v-if="isCardView && $slots['row-detail-loading']"
            #row-detail-loading="detailProps"
          >
            <slot
              name="row-detail-loading"
              v-bind="detailProps"
            />
          </template>

          <template
            v-if="isCardView && $slots['row-detail-error']"
            #row-detail-error="detailProps"
          >
            <slot
              name="row-detail-error"
              v-bind="detailProps"
            />
          </template>
        </TableRow>
      </slot>

      <!-- Row detail: after the row (or the app's row), in the same measured line -->
      <TableRowDetail
        v-if="!getItemGroup(slotProps.row) && getDetailState(slotProps.row)"
        :row="slotProps.row"
        :index="slotProps.index"
        :hidden="getDetailState(slotProps.row) === 'hidden'"
      >
        <template #default="ctx">
          <slot
            name="row-detail"
            v-bind="ctx"
          />
        </template>

        <template
          v-if="$slots['row-detail-loading']"
          #loading="loadingProps"
        >
          <slot
            name="row-detail-loading"
            v-bind="loadingProps"
          />
        </template>

        <template
          v-if="$slots['row-detail-error']"
          #error="errorProps"
        >
          <slot
            name="row-detail-error"
            v-bind="errorProps"
          />
        </template>
      </TableRowDetail>
    </template>
  </Component>
</template>
