<script setup lang="ts" generic="T, C extends IVirtualScrollerColumn = TableColumn<T>">
import { mergeProps } from 'vue'
import type { CSSProperties } from 'vue'
import type { IVirtualScrollEvent } from './types/virtual-scroll-event.type'
import type { IVirtualScrollerColumn, IVirtualScrollerProps } from './types/virtual-scroller-props.type'
import { getElementSize } from '#layers/utilities/app/functions/get-element-size'
import { getVirtualScrollerClasses } from './virtual-scroller.theme'
import { getActiveStickyIndex, normalizeStickyIndices } from './functions/virtual-scroller-sticky'
import { useVirtualList } from './functions/use-virtual-list'
import type { VirtualAlign, VirtualItem } from './functions/use-virtual-list'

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
const virtualScrollEl = shallowRef<HTMLDivElement | null>(null)
const contentEl = shallowRef<HTMLDivElement | null>(null)

function setViewport(el: HTMLDivElement | null) {
  virtualScrollEl.value = el
}

function setContent(el: HTMLDivElement | null) {
  contentEl.value = el
}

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

function getIndexes(first: number, last: number) {
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, offset) => first + offset)
}

const rowOverscan = computed(() => {
  if (!isMounted.value) {
    return 0
  }

  const pixels = Math.max(props.overscan?.top ?? 400, props.overscan?.bottom ?? 800)

  return Math.ceil(pixels / props.rowHeight)
})

// Rows start below the viewport's top padding: the virtualizer's scroll margin, so `align: 'auto' | 'end'` scrolls a
// row fully into view
const rowsOffset = ref(0)
watch(viewport.height, () => {
  const el = virtualScrollEl.value
  rowsOffset.value = el ? Number.parseFloat(getComputedStyle(el).paddingTop) || 0 : 0
})

const rowList = useVirtualList({
  count: () => rows.value.length,
  key: getItemKey,
  estimate: () => Math.max(1, estimateOverride.value ?? props.rowHeight ?? 0),
  overscan: () => rowOverscan.value,
  scrollMargin: () => rowsOffset.value,
  scroller: virtualScrollEl,
  visibleArea: () => ({ size: viewport.height.value, margin: 0 }),
  keep: () => {
    const fixedRange = rangeOverride.value ?? (isVirtual.value
      ? undefined
      : { first: 0, last: rows.value.length - 1 })

    if (fixedRange) {
      return getIndexes(fixedRange.first, Math.min(fixedRange.last, rows.value.length - 1))
    }

    // Hydration must match the populated server range
    return !isMounted.value && needsServerEstimate
      ? getIndexes(0, Math.min(initialCount, rows.value.length) - 1)
      : undefined
  },
})
const visibleItems = rowList.visible
const firstVisibleIndex = computed(() => visibleItems.value?.first.index ?? 0)
const activeStickyIndex = computed(() => {
  return getActiveStickyIndex(stickyIndices.value, firstVisibleIndex.value)
})
const renderedItems = computed(() => {
  if (cleared.value) {
    return []
  }

  const fixed = rangeOverride.value
  const items = fixed
    ? rowList.items.value.filter(item => item.index >= fixed.first && item.index <= fixed.last)
    : rowList.items.value
  const active = activeStickyIndex.value

  // The active sticky row stays rendered after it scrolls out of the range; it sticks, so its place does not matter
  if (active === undefined || active >= rows.value.length || !items.length || items.some(item => item.index === active)) {
    return items
  }

  return [{ index: active, key: getItemKey(active), start: 0, size: props.rowHeight }, ...items]
})
const virtualRows = computed(() => renderedItems.value
  .map(item => ({
    ...item,
    row: rows.value[item.index],
    isSticky: stickyIndexSet.value.has(item.index),
    isActiveSticky: item.index === activeStickyIndex.value,
    isStuck: item.index === activeStickyIndex.value && item.index < firstVisibleIndex.value,
  }))
  .filter((item): item is VirtualItem & {
    row: T
    isSticky: boolean
    isActiveSticky: boolean
    isStuck: boolean
  } => {
    return item.row !== undefined
  }))
const totalHeight = computed(() => rowList.size.value)

// Column virtualization
const columns = computed(() => props.columns ?? [])
const hasVirtualColumns = computed(() => props.virtualizeColumns && columns.value.length > 0)

// Before header DOM exists, explicit px widths give SSR a useful estimate.
const columnWidths = computed(() => columns.value.map(column => {
  return column._width || (column.width.endsWith('px') ? Number.parseFloat(column.width) : 200)
}))
const columnList = useVirtualList({
  count: () => hasVirtualColumns.value ? columns.value.length : 0,
  horizontal: true,
  key: (index: number) => {
    const column = columns.value[index] as Record<string, unknown> | undefined

    return String(column?.[props.columnKey] ?? index)
  },
  estimate: (index: number) => columnWidths.value[index] ?? 200,
  overscan: () => isMounted.value ? 1 : 0,
  scroller: () => hasVirtualColumns.value ? virtualScrollEl.value : undefined,
  keep: () => {
    if (isMounted.value || !needsServerEstimate) {
      return
    }

    // The server renders the columns of a 1280px wide viewport
    const indexes: number[] = []
    let start = 0

    for (let index = 0; index < columnWidths.value.length && start < 1280; index++) {
      indexes.push(index)
      start += columnWidths.value[index]!
    }

    return indexes
  },
})
const virtualColumns = computed(() => hasVirtualColumns.value ? columnList.items.value : [])
const visibleColumns = computed(() => hasVirtualColumns.value
  ? virtualColumns.value
      .map(item => columns.value[item.index])
      .filter((column): column is C => column !== undefined)
  : props.columns)
const totalWidth = computed(() => hasVirtualColumns.value ? columnList.size.value : undefined)
const columnPadding = computed(() => {
  const last = virtualColumns.value.at(-1)

  return {
    paddingLeft: `${virtualColumns.value[0]?.start ?? 0}px`,
    paddingRight: `${(totalWidth.value ?? 0) - (last ? last.start + last.size : 0)}px`,
  }
})
watch(columnWidths, () => columnList.refresh())

// Row measurement and scroll events
function measureRow(target: unknown, index: number) {
  rowList.measure(target, index)
}

function toScrollEventItem(item: VirtualItem) {
  return { index: item.index, key: item.key, size: item.size }
}

function emitVirtualScroll() {
  if (!isMounted.value || props.noScrollEmit || !rows.value.length || !viewport.height.value) {
    return
  }

  const visible = rowList.getVisibleItems()

  if (!visible) {
    return
  }

  const virtualStart = virtualRows.value[0]
  const virtualEnd = virtualRows.value.at(-1)

  emits('virtualScroll', {
    visibleStartItem: toScrollEventItem(visible.first),
    visibleEndItem: toScrollEventItem(visible.last),
    virtualStartItem: virtualStart && toScrollEventItem(virtualStart),
    virtualEndItem: virtualEnd && toScrollEventItem(virtualEnd),
  })
}

// Loading another page need not change scrollTop or even the content's DOM
// height. Re-evaluate the visible end after every page and viewport change.
const scrollTask = useRafTask<void>(emitVirtualScroll)
// (a horizontal scroll moves no row)
let lastScrollTop = 0
useEventListener(virtualScrollEl, 'scroll', (event: Event) => {
  const { scrollTop } = event.currentTarget as HTMLElement

  if (scrollTop !== lastScrollTop) {
    lastScrollTop = scrollTop
    rangeOverride.value = undefined
    scrollTask.schedule()
  }
}, { passive: true })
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
// Report `totalHeight` (exact measured rows) rather than `contentSize.height`, because
// the content element uses `h-full` and would otherwise ratchet upward or never shrink
// when a parent sizes itself from this event.
const contentSizeTask = useRafTask<void>(() => {
  if (!virtualScrollEl.value) {
    return
  }

  const height = totalHeight.value
  const width = contentSize.width.value
  const { extra } = getElementSize(virtualScrollEl.value, { includeBorder: true, includePadding: true, includeMargin: true })

  emits('change:contentSize', { height: height + extra.vertical, width: width + extra.horizontal })
})
watch([totalHeight, contentSize.width], () => contentSizeTask.schedule())

watch(rows, () => {
  cleared.value = false
  rangeOverride.value = undefined
  rowList.refresh()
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
    rowList.reset()
  }
  nextTick(() => {
    rowList.remeasure()
    if (!noEmit) {
      scrollTask.schedule()
    }
  })
}

function scrollToColumn(index: number) {
  columnList.scrollToIndex(index, 'auto')
}

function scrollTo(index: number, options?: { align?: VirtualAlign }) {
  rangeOverride.value = undefined
  rowList.scrollToIndex(index, options?.align ?? 'start')
}

function scrollToBottom(_payload?: { makeSure?: boolean }) {
  rangeOverride.value = undefined
  rowList.scrollToIndex(rows.value.length - 1, 'end')
}

/**
 * Home and End on the focused viewport jump to the first and the last row. The browser's own scroll for these keys
 * animates in WebKit, and a row measured on the way corrects the scroll position and stops it short of the end
 */
function handleKeydown(ev: KeyboardEvent) {
  if (ev.target !== ev.currentTarget || ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) {
    return
  }

  if (ev.key === 'Home') {
    ev.preventDefault()
    scrollTo(0)
  } else if (ev.key === 'End') {
    ev.preventDefault()
    scrollToBottom()
  }
}

type VisibleRangeOptions = {
  firstIdx?: number
  lastIdx?: number
  rowHeight?: number
}

function renderOnlyVisible(alsoRerender?: boolean, options: VisibleRangeOptions = {}) {
  if (alsoRerender) {
    rowList.reset()
  }

  const visible = rowList.getVisibleItems()
  const first = options.firstIdx ?? visible?.first.index ?? 0
  const visibleEnd = options.rowHeight
    ? first + Math.ceil(viewport.height.value / options.rowHeight)
    : visible?.last.index ?? first
  const last = options.lastIdx ?? visibleEnd

  // A cleared scroller renders nothing; the returned rows must be rendered
  cleared.value = false
  rangeOverride.value = { first, last }

  // (the kept range has its measured place, offscreen rows their estimate)
  const rendered = rowList.virtualizer.items()
    .filter(item => item.index >= first && item.index <= last)
    .map(item => ({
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
  rowList.reset()
}

function scrollToCell(position: { rowIndex: number, columnIndex: number }) {
  scrollTo(position.rowIndex)
  scrollToColumn(position.columnIndex)
}

function updateRowHeight(el: HTMLDivElement) {
  if (el?.parentElement === contentEl.value) {
    rowList.measure(el, Number(el.dataset.index), true)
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
  contentSizeTask.schedule()
})

// Styles: every part's classes, `ui` merged over the theme, resolved once for all rows
const classes = computed(() => getVirtualScrollerClasses(mergedProps.value.ui))
const contentStyle = computed(() => ({
  minHeight: `${totalHeight.value}px`,
  ...(totalWidth.value === undefined ? {} : { width: `${totalWidth.value}px` }),
}))
const rowStyle = computed(() => ({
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
    tabindex="0"
    v-bind="mergeProps(bindScrollArea?.('viewport', setViewport) ?? { ref: setViewport }, $attrs)"
    data-slot="virtual-scroller"
    :data-virtual="isMounted && isVirtual || undefined"
    class="virtual-scroll"
    :class="classes.base"
    @keydown="handleKeydown"
  >
    <div
      v-bind="bindScrollArea?.('content', setContent) ?? { ref: setContent }"
      data-slot="content"
      class="virtual-scroll__content"
      :class="classes.content"
      :style="contentStyle"
    >
      <div
        v-for="item in virtualRows"
        :key="item.key"
        :ref="el => measureRow(el, item.index)"
        data-slot="row"
        :data-index="item.index"
        :data-idx="item.index"
        :data-key="item.key"
        :data-sticky="item.isSticky || undefined"
        :data-sticky-active="item.isActiveSticky || undefined"
        :data-stuck="item.isStuck || undefined"
        class="virtual-scroll__row content-row"
        :class="classes.row"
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

<style scoped>
/* The virtualizer keeps the rows in place when one above them changes its height; the browser would move them again */
[data-slot='virtual-scroller'] {
  overflow-anchor: none;
}

/* The row geometry (the look is in the theme). `virtual-scroll*` and `content-row` stay as unstyled hooks */
[data-slot='row'] {
  transform: translate3d(var(--translate3D, 0, 0, 0));
}

[data-slot='virtual-scroller'][data-virtual] > [data-slot='content'] > [data-slot='row'] {
  position: absolute;
  top: 0;
  left: 0;
  transform: translateY(calc(var(--translateY) * 1px)) translate3d(var(--translate3D, 0, 0, 0));
}

/*
 * Only the active sticky row sticks, so consumers can tell which row is pinned (`isStuck`). Virtualized, it leaves
 * absolute positioning: it is rendered first, so in flow it sits at the top of the content and sticks to the viewport
 * while the rows after it scroll by. In normal flow (below the threshold) it sticks from its own position.
 */
[data-slot='virtual-scroller'] > [data-slot='content'] > [data-slot='row'][data-sticky-active] {
  position: sticky;
  top: 0;
  z-index: 1;
  transform: translate3d(var(--translate3D, 0, 0, 0));
}
</style>
