import { createVirtualizer } from '@ui-sdk/core'
import type { VirtualAlign, VirtualItem } from '@ui-sdk/core'
import type { MaybeRefOrGetter } from 'vue'

export type { VirtualAlign, VirtualItem }

/**
 * ui-sdk's `createVirtualizer` as Vue state: `items` and `size` follow the scroller, the rows and every reactive value
 * the options read. The virtualizer's own notifications (scroll, resize, a row measured inside ResizeObserver delivery)
 * reach Vue on the next animation frame, so consumers that resize an ancestor in response never feed a ResizeObserver
 * loop
 */
export function useVirtualList(options: {
  count: () => number
  key: (index: number) => string
  estimate: (index: number) => number
  /** Rows rendered past each edge of the viewport */
  overscan: () => number
  /** Where the rows start inside the scroller (its top padding, a header above them) */
  scrollMargin?: () => number
  horizontal?: boolean
  /** Indexes rendered whatever the scroll, with their measured place */
  keep?: () => readonly number[] | undefined
  scroller: MaybeRefOrGetter<HTMLElement | null | undefined>
  /**
   * The area `visible` reports: the viewport's length (its content box) and where the rows start in it; by default
   * the scroller's client length and `scrollMargin`
   */
  visibleArea?: () => { size: number, margin: number }
}) {
  const virtualizer = createVirtualizer({
    count: options.count,
    key: options.key,
    estimate: options.estimate,
    horizontal: options.horizontal,
    get overscan() {
      return options.overscan()
    },
    get scrollMargin() {
      return options.scrollMargin?.() ?? 0
    },
    keep: () => options.keep?.() ?? [],
  })

  const version = shallowRef(0)
  let frame: number | undefined

  const stopListening = virtualizer.subscribe(() => {
    if (frame !== undefined || typeof requestAnimationFrame === 'undefined') {
      return
    }

    frame = requestAnimationFrame(() => {
      frame = undefined
      version.value++
    })
  })

  // Every scroll, also one that renders the same rows (`visible` follows it)
  const scrollOffset = shallowRef(0)

  /** The rows to render now, in order (reads every reactive value the options read) */
  const items = computed(() => {
    void version.value

    return virtualizer.items()
  })

  /** The length of every row together */
  const size = computed(() => {
    void items.value

    return virtualizer.size()
  })

  // Measured rows, forgotten once another element shows their index or they are neither rendered nor in the document
  const measured = new Map<HTMLElement, { index: number, key: string, release: () => void }>()
  const elementOf = new Map<number, HTMLElement>()

  function forget(el: HTMLElement) {
    const entry = measured.get(el)

    if (entry) {
      entry.release()
      measured.delete(el)

      if (elementOf.get(entry.index) === el) {
        elementOf.delete(entry.index)
      }
    }
  }

  // A row's ref runs before the row is inserted, while it still belongs to the inert document of the template it was
  // cloned from, which has no ResizeObserver, or while hydration still checks it against the server's markup: a row
  // is measured after the render, once it is in the document
  const pending = new Map<HTMLElement, number>()
  let pendingFrame: number | undefined

  function measurePending(retry = true) {
    for (const [el, index] of pending) {
      if (el.isConnected) {
        pending.delete(el)
        register(el, index)
      } else if (!retry) {
        pending.delete(el)
      }
    }

    if (pending.size && retry && pendingFrame === undefined && typeof requestAnimationFrame !== 'undefined') {
      pendingFrame = requestAnimationFrame(() => {
        pendingFrame = undefined
        measurePending(false)
      })
    }
  }

  /** Measures a rendered row, now and whenever it resizes; `force` reads it again even when nothing resized */
  function measure(target: unknown, index: number, force = false) {
    if (typeof HTMLElement === 'undefined' || !(target instanceof HTMLElement)) {
      return
    }

    const current = measured.get(target)

    if (current?.index === index) {
      if (force) {
        virtualizer.measure(index, target)
        // An explicit measurement is no ResizeObserver delivery: the rows move now
        version.value++
      }

      return
    }

    if (force) {
      register(target, index)
      version.value++

      return
    }

    if (!pending.size) {
      nextTick(() => measurePending())
    }

    pending.set(target, index)
  }

  function register(target: HTMLElement, index: number) {
    forget(target)

    const previous = elementOf.get(index)

    if (previous && previous !== target) {
      forget(previous)
    }

    measured.set(target, { index, key: options.key(index), release: virtualizer.measure(index, target) })
    elementOf.set(index, target)
  }

  /** Measures every rendered row again, like after `reset` (a size that did not change fires no ResizeObserver) */
  function remeasure() {
    for (const [el, { index }] of measured) {
      if (el.isConnected) {
        virtualizer.measure(index, el)
      }
    }

    version.value++
  }

  // A row keeps its element when rows are inserted above it, so its index moves: measure it under the new one, or its
  // next resize lands on the row now at the old index
  watch(items, rendered => {
    const indexOf = new Map(rendered.map(item => [item.key, item.index]))

    for (const [el, { index, key }] of [...measured]) {
      const current = indexOf.get(key)

      if (!el.isConnected && current === undefined) {
        forget(el)
      } else if (current !== undefined && current !== index) {
        register(el, current)
      }
    }
  }, { flush: 'post' })

  // The scroller is read on every scroll and resize
  watch(() => toValue(options.scroller), (el, _previous, onCleanup) => {
    if (el) {
      const onScroll = () => {
        scrollOffset.value = options.horizontal ? el.scrollLeft : el.scrollTop
      }
      const disconnect = virtualizer.connect(el)

      el.addEventListener('scroll', onScroll, { passive: true })
      onCleanup(() => {
        disconnect()
        el.removeEventListener('scroll', onScroll)
      })
      onScroll()
      version.value++
    }
  }, { immediate: true, flush: 'post' })

  /**
   * The rows the viewport shows, from the rendered ones: the first whose end is past the scroll offset and the last
   * that starts before the viewport's end
   */
  function getVisibleItems(): { first: VirtualItem, last: VirtualItem } | undefined {
    const el = toValue(options.scroller)

    if (!el) {
      return
    }

    const area = options.visibleArea?.() ?? {
      size: options.horizontal ? el.clientWidth : el.clientHeight,
      margin: options.scrollMargin?.() ?? 0,
    }
    const offset = (options.horizontal ? el.scrollLeft : el.scrollTop) - area.margin
    const viewport = area.size
    let first: VirtualItem | undefined
    let last: VirtualItem | undefined

    for (const item of virtualizer.items()) {
      if (item.start + item.size > offset && item.start < offset + viewport) {
        first ??= item
        last = item
      }
    }

    return first && last ? { first, last } : undefined
  }

  /** The first and the last row the viewport shows now */
  const visible = computed(() => {
    void items.value
    void scrollOffset.value

    return getVisibleItems()
  })

  /** How far the rows are scrolled (0 without a scroller, as on the server) */
  const offset = computed(() => {
    void items.value
    void scrollOffset.value

    const el = toValue(options.scroller)
    const margin = options.visibleArea?.().margin ?? options.scrollMargin?.() ?? 0

    return el ? Math.max(0, (options.horizontal ? el.scrollLeft : el.scrollTop) - margin) : 0
  })

  function scrollToIndex(index: number, align: VirtualAlign = 'start') {
    const count = options.count()

    if (count) {
      virtualizer.scrollToIndex(Math.max(0, Math.min(index, count - 1)), { align })
    }
  }

  onScopeDispose(() => {
    stopListening()

    if (frame !== undefined) {
      cancelAnimationFrame(frame)
    }

    for (const { release } of measured.values()) {
      release()
    }

    measured.clear()
    elementOf.clear()
    pending.clear()

    if (pendingFrame !== undefined) {
      cancelAnimationFrame(pendingFrame)
    }
  })

  return {
    virtualizer,
    items,
    size,
    measure,
    remeasure,
    getVisibleItems,
    visible,
    offset,
    scrollToIndex,
    /** Forgets every measured size and measures the rendered rows again */
    reset: () => {
      virtualizer.reset()
      remeasure()
    },
    /** Lays the rows out again (rows replaced with as many others) */
    refresh: () => virtualizer.refresh(),
  }
}
