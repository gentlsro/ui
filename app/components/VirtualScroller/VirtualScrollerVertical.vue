<script setup lang="ts" vapor generic="T extends IItem = IItem">
import type { IVirtualScrollEvent } from './types/virtual-scroll-event.type'
import type { IVirtualScrollerVerticalProps } from './types/virtual-scroller-vertical-props.type'
import type { VirtualItem } from './functions/use-virtual-list'
import { getVirtualScrollerClasses } from './virtual-scroller.theme'
import { getActiveStickyIndex, normalizeStickyIndices } from './functions/virtual-scroller-sticky'
import { useVirtualList } from './functions/use-virtual-list'

const props = withDefaults(defineProps<IVirtualScrollerVerticalProps<T>>(), {
  ...getComponentProps('virtualScrollerVertical'),
})
const emits = defineEmits<{
  (e: 'virtualScroll', payload: IVirtualScrollEvent): void
  (e: 'change:contentSize', payload: { height: number }): void
}>()
const mergedProps = computed(() => getComponentMergedProps('virtualScrollerVertical', props))
const rows = computed(() => props.rows ?? [])
const containerEl = useTemplateRef<HTMLDivElement>('containerEl')
const contentEl = useTemplateRef<HTMLDivElement>('contentEl')
const scrollerEl = computed(() => props.virtualizerOptions?.getScrollElement?.() ?? containerEl.value)
const viewport = useElementSize(containerEl)
const isMounted = ref(false)
let disposed = false
onScopeDispose(() => disposed = true)

const cleared = ref(false)
const estimateOverride = ref<number>()
const rangeOverride = ref<{ first: number, last: number }>()
const stickyIndices = computed(() => normalizeStickyIndices(props.stickyIndices))
const stickyIndexSet = computed(() => new Set(stickyIndices.value))

function getItemKey(index: number) {
  const row = rows.value[index]

  return String(get(Array.isArray(row) ? row[0] : row, props.rowKey ?? 'id') ?? index)
}

function getIndexes(first: number, last: number) {
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, offset) => first + offset)
}

const list = useVirtualList({
  count: () => rows.value.length,
  key: getItemKey,
  estimate: () => estimateOverride.value ?? props.rowHeight ?? 28,
  overscan: () => props.virtualizerOptions?.overscan ?? 5,
  scrollMargin: () => props.virtualizerOptions?.scrollMargin ?? 0,
  scroller: scrollerEl,
  visibleArea: () => ({ size: viewport.height.value, margin: props.virtualizerOptions?.scrollMargin ?? 0 }),
  keep: () => {
    const fixed = rangeOverride.value

    if (fixed) {
      return getIndexes(fixed.first, Math.min(fixed.last, rows.value.length - 1))
    }

    // Before the viewport is known (the server and hydration), `initialRowsRenderCount` rows and the overscan
    const initialCount = (props.initialRowsRenderCount ?? 6) + (props.virtualizerOptions?.overscan ?? 5)

    return isMounted.value ? undefined : getIndexes(0, Math.min(rows.value.length, initialCount) - 1)
  },
})

const visibleItems = list.visible
const activeStickyIndex = computed(() => {
  return getActiveStickyIndex(stickyIndices.value, visibleItems.value?.first.index ?? 0)
})
const virtualRows = computed(() => {
  if (cleared.value) {
    return []
  }

  const fixed = rangeOverride.value
  const items = fixed
    ? list.items.value.filter(item => item.index >= fixed.first && item.index <= fixed.last)
    : list.items.value
  const active = activeStickyIndex.value

  // The active sticky row stays rendered once it scrolled away; it sticks, so its place does not matter
  if (active === undefined || active >= rows.value.length || !items.length || items.some(item => item.index === active)) {
    return items
  }

  return [{ index: active, key: getItemKey(active), start: 0, size: props.rowHeight ?? 28 }, ...items]
})
const renderedVirtualRows = computed(() => virtualRows.value.map(item => ({
  ...item,
  isSticky: stickyIndexSet.value.has(item.index),
  isActiveSticky: activeStickyIndex.value === item.index,
  positionStyle: activeStickyIndex.value === item.index
    ? { position: 'sticky' as const }
    : { 'position': 'absolute' as const, '--translateY': item.start },
})))
const totalHeight = computed(() => list.size.value)
const contentStyle = computed(() => ({ height: `${totalHeight.value}px` }))

function toScrollItem(item: VirtualItem) {
  return { index: item.index, key: item.key, size: item.size }
}

function emitVirtualScrollEvent() {
  if (!isMounted.value || disposed || cleared.value || props.noScrollEmit || !rows.value.length || !viewport.height.value) {
    return
  }

  const visible = list.getVisibleItems()

  if (!visible) {
    return
  }

  const start = virtualRows.value[0]
  const end = virtualRows.value.at(-1)

  emits('virtualScroll', {
    visibleStartItem: toScrollItem(visible.first),
    visibleEndItem: toScrollItem(visible.last),
    virtualStartItem: start && toScrollItem(start),
    virtualEndItem: end && toScrollItem(end),
  })
}

const scrollTask = useRafTask<void>(emitVirtualScrollEvent)
const contentTask = useRafTask<void>(() => {
  if (isMounted.value) {
    emits('change:contentSize', { height: totalHeight.value })
    scrollTask.schedule()
  }
})
// (a horizontal scroll moves no row)
let lastScrollTop = 0
useEventListener(scrollerEl, 'scroll', (event: Event) => {
  const { scrollTop } = event.currentTarget as HTMLElement

  if (scrollTop !== lastScrollTop) {
    lastScrollTop = scrollTop
    rangeOverride.value = undefined
    scrollTask.schedule()
  }
}, { passive: true })
watch([totalHeight, viewport.height], () => contentTask.schedule())
watch(rows, () => {
  cleared.value = false
  rangeOverride.value = undefined
  list.refresh()
  if (!props.fetchMore) {
    estimateOverride.value = undefined
    rerender(true)
  }
})

function rerender(noEmit = false, resetHeights = true) {
  if (disposed) {
    return
  }
  cleared.value = false
  rangeOverride.value = undefined
  if (resetHeights) {
    list.reset()
  }
  nextTick(() => {
    if (!disposed) {
      list.remeasure()
      if (!noEmit) {
        scrollTask.schedule()
      }
    }
  })
}

function clear(options?: { rowHeight?: number }) {
  if (!disposed) {
    estimateOverride.value = options?.rowHeight
    cleared.value = true
    rangeOverride.value = undefined
    list.reset()
  }
}

function renderOnlyVisible(alsoRerender = false, options: { firstIdx?: number, lastIdx?: number, rowHeight?: number } = {}) {
  if (disposed) {
    return { rows: [], firstRow: null, lastRow: null }
  }
  cleared.value = false
  if (alsoRerender) {
    list.reset()
  }
  const visible = list.getVisibleItems()
  const first = Math.max(0, Math.min(options.firstIdx ?? visible?.first.index ?? 0, rows.value.length))
  const end = options.rowHeight ? first + Math.ceil(viewport.height.value / options.rowHeight) - 1 : visible?.last.index ?? first
  const last = Math.min(options.lastIdx ?? end, rows.value.length - 1)
  rangeOverride.value = { first, last }
  const rendered = list.virtualizer.items()
    .filter(item => item.index >= first && item.index <= last)
    .map(item => ({
      ref: rows.value[item.index],
      id: item.key,
      idx: item.index,
      style: { '--translateY': item.start },
    }))

  return { rows: rendered, firstRow: rendered[0] ?? null, lastRow: rendered.at(-1) ?? null }
}

function measureRow(target: unknown, index: number) {
  if (!disposed) {
    list.measure(target, index)
  }
}

function updateRowHeight(element: HTMLDivElement) {
  if (!disposed && element?.isConnected && element.parentElement === contentEl.value) {
    list.measure(element, Number(element.dataset.index), true)
  }
}

function scrollTo(index: number) {
  if (!disposed) {
    rangeOverride.value = undefined
    list.scrollToIndex(index, 'start')
  }
}

// Styles: every part's classes, `ui` merged over the theme, resolved once for all rows
const classes = computed(() => getVirtualScrollerClasses(mergedProps.value.ui))
const slotStyle = computed(() => ({ minHeight: `${props.rowHeight}px` }))

/**
 * The element's border box in document coordinates, exactly what mezr's `getRect(el)` returned: its default edge is
 * the border box, which is the bounding client rect (padding, border and scrollbar adjustments only apply to the other
 * edges), offset by the scroll of the element's own window.
 */
function getDocumentRect(el: HTMLElement) {
  const { width, height, left, top } = el.getBoundingClientRect()
  const view = el.ownerDocument.defaultView
  const x = left + (view?.scrollX ?? 0)
  const y = top + (view?.scrollY ?? 0)

  return { width, height, left: x, top: y, right: x + width, bottom: y + height }
}

defineExpose({
  element: containerEl,
  scrollToTop: () => scrollTo(0),
  scrollToBottom: () => {
    if (!disposed) {
      rangeOverride.value = undefined
      list.scrollToIndex(rows.value.length - 1, 'end')
    }
  },
  scrollTo,
  focus: () => containerEl.value?.focus(),
  rerender,
  clear,
  triggerScrollEvent: emitVirtualScrollEvent,
  renderOnlyVisible,
  updateRowHeight,
  getDimensions: () => ({
    virtualScroll: containerEl.value ? getDocumentRect(containerEl.value) : undefined,
    container: contentEl.value ? getDocumentRect(contentEl.value) : undefined,
  }),
})
onMounted(() => {
  isMounted.value = true
  contentTask.schedule()
})
</script>

<template>
  <div
    ref="containerEl"
    data-slot="virtual-scroller"
    data-virtual
    class="virtual-scroll"
    :class="classes.base"
    tabindex="0"
  >
    <div
      ref="contentEl"
      data-slot="content"
      class="virtual-scroll__content"
      :class="classes.content"
      :style="contentStyle"
    >
      <template
        v-for="virtualRow in renderedVirtualRows"
        :key="virtualRow.key"
      >
        <div
          :ref="el => measureRow(el, virtualRow.index)"
          data-slot="row"
          :data-index="virtualRow.index"
          :data-idx="virtualRow.index"
          :data-key="virtualRow.key"
          :data-sticky="virtualRow.isSticky || undefined"
          :data-sticky-active="virtualRow.isActiveSticky || undefined"
          class="virtual-scroll__row content-row"
          :class="classes.row"
          :style="{
            ...(rowHeight && { minHeight: `${rowHeight}px` }),
            ...virtualRow.positionStyle,
            'top': 0,
            'left': 0,
            '--rowHeight': virtualRow.size,
          }"
        >
          <!-- Content -->
          <slot
            :row="rows[virtualRow.index]!"
            :index="virtualRow.index"
            :is-sticky="virtualRow.isSticky"
            :is-active-sticky="virtualRow.isActiveSticky"
            :style="slotStyle"
          />
        </div>
      </template>

      <slot name="inner-content" />
    </div>

    <slot name="inner" />
  </div>
</template>

<style scoped>
/* The row geometry (the look is in the theme). `virtual-scroll*` and `content-row` stay as unstyled hooks */
[data-slot='content'] > [data-slot='row']:not([data-sticky-active]) {
  transform: translateY(calc(var(--translateY) * 1px));
}

[data-slot='content'] > [data-slot='row'][data-sticky] {
  z-index: 1;
}
</style>
