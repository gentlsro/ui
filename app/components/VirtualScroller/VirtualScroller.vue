<script setup lang="ts" vapor generic="T, C extends IVirtualScrollerColumn = TableColumn<T>">
import type { CSSProperties } from 'vue'
import { defaultRangeExtractor, useVirtualizer } from '@tanstack/vue-virtual'
import type { Range, ScrollToOptions, VirtualItem } from '@tanstack/vue-virtual'
import type { IVirtualScrollEvent } from './types/virtual-scroll-event.type'
import type { IVirtualScrollerColumn, IVirtualScrollerProps } from './types/virtual-scroller-props.type'
import { getElementSize } from '#layers/utilities/app/functions/get-element-size'
import { VIRTUAL_SCROLLER_DEFAULT_PROPS } from './constants/virtual-scroller-default-props'
import {
  addActiveStickyIndex,
  getActiveStickyIndex,
  normalizeStickyIndices,
} from './functions/virtual-scroller-sticky'

// Forward attributes and listeners once, to the actual scroll viewport.
defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<IVirtualScrollerProps<T, C>>(), {
  ...getComponentProps('virtualScroller'),
  virtualizeColumns: false,
  columnKey: 'field',
})
const emits = defineEmits<{
  (e: 'virtualScroll', payload: IVirtualScrollEvent): void
  (e: 'change:contentSize', payload: { height: number, width: number }): void
}>()
defineSlots<{
  'inner'?: () => any
  'inner-content'?: () => any
  'default': (props: {
    row: T
    index: number
    columns?: C[]
    style: CSSProperties
    isSticky: boolean
    isActiveSticky: boolean
    /** The active sticky row is pinned away from its own position (rows below it are scrolling by) */
    isStuck: boolean
  }) => any
}>()

// Viewport and data
const virtualScrollEl = useTemplateRef<HTMLDivElement>('virtualScrollEl')
const contentEl = useTemplateRef<HTMLDivElement>('contentEl')
const viewport = useElementSize(virtualScrollEl)
const contentSize = useElementSize(contentEl)
const isMounted = ref(false)
const rows = computed(() => props.rows ?? [])
const isVirtual = computed(() => rows.value.length > props.threshold)
const mergedProps = computed(() => getComponentMergedProps('virtualScroller', props))

// Row virtualization
const cleared = ref(false)
const estimateOverride = ref<number>()
const rangeOverride = ref<{ first: number, last: number }>()
const initialCount = props.initialRowsRenderCount ?? Math.ceil(2160 / props.rowHeight)
// Hydration must match the populated server range. Fresh client mounts can
// wait for TanStack's connected viewport measurement instead of constructing
// and discarding the SSR estimate (including offscreen virtual columns).
const nuxtApp = useNuxtApp()
const needsServerEstimate = import.meta.server
  || (nuxtApp.isHydrating && nuxtApp.payload.serverRendered)

function getItemKey(index: number) {
  const row = rows.value[index]

  return String(get(Array.isArray(row) ? row[0] : row, props.rowKey) ?? index)
}

const stickyIndices = computed(() => normalizeStickyIndices(props.stickyIndices))
const stickyIndexSet = computed(() => new Set(stickyIndices.value))

const baseRangeExtractor = computed(() => {
  if (cleared.value) {
    return () => []
  }

  const fixedRange = rangeOverride.value ?? (isVirtual.value
    ? undefined
    : { first: 0, last: rows.value.length - 1 })

  if (!fixedRange) {
    return defaultRangeExtractor
  }

  return (range: Range) => {
    const last = Math.min(fixedRange.last, range.count - 1)
    const count = Math.max(0, last - fixedRange.first + 1)

    return Array.from({ length: count }, (_, index) => fixedRange.first + index)
  }
})
// The active sticky row stays rendered after it scrolls out of the range
const rowRangeExtractor = computed(() => {
  const extract = baseRangeExtractor.value

  if (cleared.value || !stickyIndices.value.length) {
    return extract
  }

  return (range: Range) => addActiveStickyIndex(extract(range), {
    activeIndex: getActiveStickyIndex(stickyIndices.value, range.startIndex),
    count: range.count,
  })
})
const rowOverscan = computed(() => {
  if (!isMounted.value) {
    return 0
  }

  const pixels = Math.max(props.overscan?.top ?? 400, props.overscan?.bottom ?? 800)

  return Math.ceil(pixels / props.rowHeight)
})

// Rows start below the viewport's top padding, which TanStack does not measure.
// Reserve it at the end so `align: 'auto' | 'end'` scrolls a row fully into view.
const rowScrollPaddingEnd = ref(0)
watch(viewport.height, () => {
  const el = virtualScrollEl.value
  rowScrollPaddingEnd.value = el ? Number.parseFloat(getComputedStyle(el).paddingTop) || 0 : 0
})
const rowVirtualizer = useVirtualizer<HTMLDivElement, HTMLDivElement>(computed(() => ({
  count: rows.value.length,
  getScrollElement: () => virtualScrollEl.value,
  estimateSize: () => estimateOverride.value ?? props.rowHeight ?? 0,
  getItemKey,
  rangeExtractor: rowRangeExtractor.value,
  initialRect: { width: 0, height: needsServerEstimate ? initialCount * props.rowHeight : 0 },
  overscan: rowOverscan.value,
  scrollPaddingEnd: rowScrollPaddingEnd.value,
  // Row measurement changes rendered geometry; defer it out of ResizeObserver delivery.
  useAnimationFrameWithResizeObserver: true,
})))
const firstVisibleIndex = computed(() => rowVirtualizer.value.range?.startIndex)
const activeStickyIndex = computed(() => {
  return getActiveStickyIndex(stickyIndices.value, firstVisibleIndex.value)
})
const virtualRows = computed(() => rowVirtualizer.value
  .getVirtualItems()
  .map(item => ({
    ...item,
    row: rows.value[item.index],
    isSticky: stickyIndexSet.value.has(item.index),
    isActiveSticky: item.index === activeStickyIndex.value,
    isStuck: item.index === activeStickyIndex.value && item.index < (firstVisibleIndex.value ?? 0),
  }))
  .filter((item): item is VirtualItem & {
    row: T
    isSticky: boolean
    isActiveSticky: boolean
    isStuck: boolean
  } => {
    return item.row !== undefined
  }))
const totalHeight = computed(() => rowVirtualizer.value.getTotalSize())

// Column virtualization
const columns = computed(() => props.columns ?? [])
const hasVirtualColumns = computed(() => props.virtualizeColumns && columns.value.length > 0)

// Before header DOM exists, explicit px widths give SSR a useful estimate.
const columnWidths = computed(() => columns.value.map(column => {
  return column._width || (column.width.endsWith('px') ? Number.parseFloat(column.width) : 200)
}))
const columnVirtualizer = useVirtualizer<HTMLDivElement, HTMLDivElement>(computed(() => ({
  count: hasVirtualColumns.value ? columns.value.length : 0,
  horizontal: true,
  enabled: hasVirtualColumns.value,
  getScrollElement: () => virtualScrollEl.value,
  getItemKey: (index: number) => {
    const column = columns.value[index] as Record<string, unknown> | undefined

    return String(column?.[props.columnKey] ?? index)
  },
  estimateSize: (index: number) => columnWidths.value[index] ?? 200,
  initialRect: { width: needsServerEstimate ? 1280 : 0, height: 0 },
  overscan: isMounted.value ? 1 : 0,
})))
const virtualColumns = computed(() => columnVirtualizer.value.getVirtualItems())
const visibleColumns = computed(() => hasVirtualColumns.value
  ? virtualColumns.value
      .map(item => columns.value[item.index])
      .filter((column): column is C => column !== undefined)
  : props.columns)
const totalWidth = computed(() => hasVirtualColumns.value ? columnVirtualizer.value.getTotalSize() : undefined)
const columnPadding = computed(() => ({
  paddingLeft: `${virtualColumns.value[0]?.start ?? 0}px`,
  paddingRight: `${(totalWidth.value ?? 0) - (virtualColumns.value.at(-1)?.end ?? 0)}px`,
}))
watch(columnWidths, () => {
  columnVirtualizer.value.measure()
})

// Row measurement and scroll events
function measureRow(target: unknown) {
  const el = target instanceof HTMLDivElement ? target : null

  // Vapor assigns function refs before insertion. Measuring that detached row
  // as zero would make TanStack compensate the scroll offset when it grows.
  nextTick(() => {
    if (!el || el.isConnected) {
      rowVirtualizer.value.measureElement(el)
    }
  })
}

function toScrollEventItem(item: VirtualItem) {
  return { index: item.index, key: String(item.key), size: item.size }
}

function emitVirtualScroll() {
  if (!isMounted.value || props.noScrollEmit || !rows.value.length || !viewport.height.value) {
    return
  }

  const virtualizer = rowVirtualizer.value
  const offset = virtualScrollEl.value?.scrollTop ?? virtualizer.scrollOffset ?? 0
  const first = virtualizer.getVirtualItemForOffset(offset)
  const last = virtualizer.getVirtualItemForOffset(offset + viewport.height.value - 1)

  if (!first || !last) {
    return
  }

  const virtualStart = virtualRows.value[0]
  const virtualEnd = virtualRows.value.at(-1)

  emits('virtualScroll', {
    visibleStartItem: toScrollEventItem(first),
    visibleEndItem: toScrollEventItem(last),
    virtualStartItem: virtualStart && toScrollEventItem(virtualStart),
    virtualEndItem: virtualEnd && toScrollEventItem(virtualEnd),
  })
}

// Loading another page need not change scrollTop or even the content's DOM
// height. Re-evaluate the visible end after every page and viewport change.
const scrollTask = useRafTask<void>(emitVirtualScroll)
watch(() => rowVirtualizer.value.scrollOffset, () => {
  rangeOverride.value = undefined
  scrollTask.schedule()
})
watch(
  [rows, viewport.height, totalHeight],
  ([data, height, total], [previousData, previousHeight]) => {
    const replacing = data !== previousData && !props.fetchMore
    if (replacing || height !== previousHeight || total <= height) {
      scrollTask.schedule()
    }
  },
  { flush: 'post' },
)
// Consumers can resize an ancestor in response (for example a Selector menu).
// Deliver outside ResizeObserver's loop and cancel pending work with the owner.
const contentSizeTask = useRafTask<void>(() => {
  const height = contentSize.height.value
  const width = contentSize.width.value
  const { extra } = virtualScrollEl.value
    ? getElementSize(virtualScrollEl.value, { includeBorder: true, includePadding: true, includeMargin: true })
    : { extra: { vertical: 0, horizontal: 0 } }

  emits('change:contentSize', { height: height + extra.vertical, width: width + extra.horizontal })
})
watch([contentSize.height, contentSize.width], () => contentSizeTask.schedule())

watch(rows, () => {
  cleared.value = false
  rangeOverride.value = undefined
  if (!props.fetchMore) {
    estimateOverride.value = undefined
    rerender(true)
  }
})
watch(viewport.width, () => {
  if (isMounted.value && props.watchWidth !== false) {
    rerender(true)
  }
})

// Rendering and navigation
function rerender(noEmit = false, resetHeights = true) {
  cleared.value = false
  rangeOverride.value = undefined
  if (resetHeights) {
    rowVirtualizer.value.measure()
  }
  nextTick(() => {
    contentEl.value?.querySelectorAll<HTMLDivElement>(':scope > [data-index]').forEach(measureRow)
    if (!noEmit) {
      scrollTask.schedule()
    }
  })
}

function scrollToColumn(index: number) {
  columnVirtualizer.value.scrollToIndex(index, { align: 'auto' })
}

function scrollTo(index: number, options?: Pick<ScrollToOptions, 'align'>) {
  rangeOverride.value = undefined
  rowVirtualizer.value.scrollToIndex(index, { align: options?.align ?? 'start' })
}

function scrollToBottom(_payload?: { makeSure?: boolean }) {
  rangeOverride.value = undefined
  rowVirtualizer.value.scrollToIndex(rows.value.length - 1, { align: 'end' })
}

type VisibleRangeOptions = {
  firstIdx?: number
  lastIdx?: number
  rowHeight?: number
}

function renderOnlyVisible(alsoRerender?: boolean, options: VisibleRangeOptions = {}) {
  const virtualizer = rowVirtualizer.value
  const range = virtualizer.calculateRange()
  const first = options.firstIdx ?? range?.startIndex ?? 0
  const visibleEnd = options.rowHeight
    ? first + Math.ceil(viewport.height.value / options.rowHeight)
    : range?.endIndex ?? first
  const last = options.lastIdx ?? visibleEnd

  // A cleared scroller renders nothing; the returned rows must be rendered
  cleared.value = false
  rangeOverride.value = { first, last }

  if (alsoRerender) {
    virtualizer.measure()
    virtualizer.calculateRange()
  }

  // calculateRange refreshes the public cache, including offscreen estimates.
  const rendered = virtualizer.measurementsCache.slice(first, last + 1).map(item => ({
    ref: rows.value[item.index],
    id: item.key,
    idx: item.index,
    style: { '--translateY': item.start },
  }))

  return { rows: rendered, firstRow: rendered[0] ?? null, lastRow: rendered.at(-1) ?? null }
}

function clear(payload?: { rowHeight?: number }) {
  estimateOverride.value = payload?.rowHeight
  cleared.value = true
  rowVirtualizer.value.measure()
}

function scrollToCell(position: { rowIndex: number, columnIndex: number }) {
  scrollTo(position.rowIndex)
  scrollToColumn(position.columnIndex)
}

function updateRowHeight(el: HTMLDivElement) {
  if (el?.parentElement === contentEl.value) {
    measureRow(el)
  }
}

// Public API
defineExpose({
  element: virtualScrollEl,
  scrollToTop: () => scrollTo(0),
  scrollToBottom,
  scrollTo,
  scrollToColumn,
  scrollToCell,
  focus: () => virtualScrollEl.value?.focus(),
  rerender,
  clear,
  triggerScrollEvent: emitVirtualScroll,
  renderOnlyVisible,
  updateRowHeight,
  getDimensions: () => ({ virtualScroll: viewport, container: contentSize }),
})

onMounted(() => {
  isMounted.value = true
  scrollTask.schedule()
})

// Styles
const containerClass = computed(() => mergedProps.value.ui?.containerClass?.({
  defaults: VIRTUAL_SCROLLER_DEFAULT_PROPS.ui.containerClass(),
}))
const containerStyle = computed(() => mergedProps.value.ui?.containerStyle?.())
const contentClass = computed(() => mergedProps.value.ui?.contentClass?.({
  defaults: VIRTUAL_SCROLLER_DEFAULT_PROPS.ui.contentClass(),
}))
const contentStyle = computed(() => ({
  ...mergedProps.value.ui?.contentStyle?.(),
  minHeight: `${totalHeight.value}px`,
  ...(totalWidth.value === undefined ? {} : { width: `${totalWidth.value}px` }),
}))
const rowClass = computed(() => mergedProps.value.ui?.rowClass?.({
  defaults: VIRTUAL_SCROLLER_DEFAULT_PROPS.ui.rowClass(),
}))
const rowStyle = computed(() => ({
  ...mergedProps.value.ui?.rowStyle?.(),
  ...(hasVirtualColumns.value ? columnPadding.value : {}),
  minHeight: `${props.rowHeight}px`,
}))

// One object for all rows: a new one per render would change every row's props,
// re-rendering all of them whenever the virtualizer updates
const slotStyle = computed(() => ({ minHeight: `${props.rowHeight}px` }))

function getRowStyle(item: VirtualItem) {
  return {
    ...rowStyle.value,
    '--rowHeight': item.size,
    '--translateY': item.start,
  }
}
</script>

<template>
  <div
    ref="virtualScrollEl"
    v-bind="$attrs"
    class="virtual-scroll"
    :class="[containerClass, { 'is-virtual': isMounted && isVirtual }]"
    :style="containerStyle"
    tabindex="0"
  >
    <div
      ref="contentEl"
      class="virtual-scroll__content"
      :class="contentClass"
      :style="contentStyle"
    >
      <div
        v-for="item in virtualRows"
        :key="String(item.key)"
        :ref="measureRow"
        :data-index="item.index"
        :data-idx="item.index"
        :data-key="String(item.key)"
        class="virtual-scroll__row content-row"
        :class="[rowClass, {
          'is-sticky': item.isSticky,
          'is-sticky-active': item.isActiveSticky,
          'is-stuck': item.isStuck,
        }]"
        :style="getRowStyle(item)"
      >
        <slot
          :row="item.row"
          :index="item.index"
          :columns="visibleColumns"
          :style="slotStyle"
          :is-sticky="item.isSticky"
          :is-active-sticky="item.isActiveSticky"
          :is-stuck="item.isStuck"
        >
          {{ item.row }}
        </slot>
      </div>
      <slot name="inner-content" />
      <slot name="inner" />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.virtual-scroll {
  @apply relative overflow-auto outline-none;
}

.virtual-scroll__content {
  @apply relative;
}

.virtual-scroll__row {
  @apply flex w-full;

  transform: translate3d(var(--translate3D, 0, 0, 0));
}

.virtual-scroll.is-virtual .virtual-scroll__row {
  @apply absolute left-0 top-0;

  transform: translateY(calc(var(--translateY) * 1px)) translate3d(var(--translate3D, 0, 0, 0));
}

// Only the active sticky row sticks, so consumers can tell which row is pinned (`isStuck`).
// Virtualized, it leaves absolute positioning: it is rendered first, so in flow it sits at the top of the content
// and sticks to the viewport while the rows after it scroll by. In normal flow (below the threshold) it sticks
// from its own position.
.virtual-scroll__row.is-sticky-active {
  @apply sticky top-0 z-1;
}

.virtual-scroll.is-virtual .virtual-scroll__row.is-sticky-active {
  @apply sticky top-0;

  transform: translate3d(var(--translate3D, 0, 0, 0));
}
</style>
