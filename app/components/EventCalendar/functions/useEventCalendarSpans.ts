import { createSpans, isSpanFree } from '@ui-sdk/core'
import type { Span, SpansDraft, SpansOptions } from '@ui-sdk/core'

export type EventCalendarSpansState<S extends Span> = {
  spans: S[]
  draft: SpansDraft<S> | null
}

type Listener = (liveOnly: boolean, delivered: boolean, changed: readonly string[]) => void

/**
 * `@ui-sdk/core`'s `createSpans` (draw, move and resize ranges on tracks, with the keyboard, announcements and
 * auto-scroll) outside a ui-sdk primitive: it only needs a store with `get` / `set` / `subscribe` and an `onDestroy`,
 * so a `shallowRef` stands in for the primitive's store.
 *
 * `source` is the spans the props describe; they replace the store's spans whenever they change. A commit writes the
 * new spans into the store at once (before the `v-model` round trip), so a dropped span doesn't flash back for a frame.
 *
 * Without `overlap`, `createSpans` stops a drag where it would overlap, so the span sticks at the last free place
 * while the pointer goes on, then jumps past the neighbour. Here the spans may overlap for `createSpans`, and each
 * draft is settled instead: a moved span takes the free place nearest the pointer, a pulled edge or a drawn span stops
 * at the neighbour. A key that would overlap is refused, as before
 */
export function useEventCalendarSpans<S extends Span>(
  source: () => S[],
  options: Omit<SpansOptions<EventCalendarSpansState<S>, S>, 'key' | 'draft' | 'set'> & {
    set: (value: S[], details: Parameters<SpansOptions<EventCalendarSpansState<S>, S>['set']>[1]) => boolean

    /** Whether a span may move to its new track; without it, to any */
    allow?: (span: S) => boolean
  },
) {
  const state = shallowRef<EventCalendarSpansState<S>>({ spans: source(), draft: null })
  const separate = options.overlap === false
  const listeners = new Set<Listener>()

  const store = {
    get: () => state.value,
    set(patch: Partial<EventCalendarSpansState<S>>) {
      const changed = (Object.keys(patch) as Array<keyof EventCalendarSpansState<S>>).filter(
        key => patch[key] !== state.value[key],
      )

      if (!changed.length) {
        return
      }

      // (over a track it may not go to, it stays at its last place)
      const moved = patch.draft?.action === 'move' ? patch.draft.spans.find(item => item.id === patch.draft!.id) : undefined

      if (moved && options.allow && !options.allow(moved)) {
        return
      }

      if (separate && patch.draft) {
        const draft = settle(patch.draft)

        if (!draft) {
          return
        }

        patch = { ...patch, draft }
      }

      state.value = { ...state.value, ...patch }
      listeners.forEach(listener => listener(false, false, changed))
    },
    subscribe(listener: Listener) {
      listeners.add(listener)

      return () => listeners.delete(listener)
    },
  }

  /** The draft with its span in a free place, or undefined to keep the draft that shows */
  function settle(draft: SpansDraft<S>): SpansDraft<S> | undefined {
    const span = draft.spans.find(item => item.id === draft.id)

    if (!span || isSpanFree(draft.spans, span)) {
      return draft
    }

    const original = state.value.spans.find(item => item.id === draft.id)
    const others = draft.spans
      .filter(item => item.id !== span.id && item.track === span.track)
      .sort((a, b) => a.start - b.start)
    let next: S | undefined

    if (draft.action === 'move') {
      next = nearestFree(span, others)
    } else if (draft.action === 'resize' && original) {
      next = span.start === original.start
        ? { ...span, end: Math.min(span.end, ...others.filter(item => item.start >= span.start).map(item => item.start)) }
        : { ...span, start: Math.max(span.start, ...others.filter(item => item.end <= span.end).map(item => item.end)) }

      if (next.end - next.start < (options.minSize?.() ?? options.step?.() ?? 1) || !isSpanFree(draft.spans, next)) {
        next = undefined
      }
    }

    return next ? { ...draft, spans: draft.spans.map(item => (item.id === span.id ? next! : item)) } : undefined
  }

  /** The place of `span`'s length nearest to it between the other spans of its track */
  function nearestFree(span: S, others: S[]) {
    const size = span.end - span.start
    const min = options.min?.() ?? 0
    const max = options.max?.() ?? 100
    let best: S | undefined

    for (let index = 0; index <= others.length; index++) {
      const from = index === 0 ? min : others[index - 1]!.end
      const to = index === others.length ? max : others[index]!.start

      if (to - from < size) {
        continue
      }

      const start = Math.min(Math.max(span.start, from), to - size)

      if (!best || Math.abs(start - span.start) < Math.abs(best.start - span.start)) {
        best = { ...span, start, end: start + size }
      }
    }

    return best
  }

  const cleanups: Array<() => void> = []

  onScopeDispose(() => {
    cleanups.splice(0).forEach(cleanup => cleanup())
    listeners.clear()
  })

  watch(source, spans => store.set({ spans }), { flush: 'sync' })

  function commit(value: S[], details: Parameters<typeof options.set>[1]) {
    const span = value.find(item => item.id === details.id)

    if (separate && span && details.action !== 'delete' && !isSpanFree(value, span)) {
      return false
    }

    if (span && details.action === 'move' && options.allow && !options.allow(span)) {
      return false
    }

    const before = state.value.spans
    const accepted = options.set(value, details)

    // The model may already have come back through `source` (a synchronous v-model); its spans win over `value`,
    // whose ids may be stale (a drawn span, a bar that moved to another week)
    if (accepted && state.value.spans === before) {
      store.set({ spans: value })
    }

    return accepted
  }

  /** Adds a span of the default size at a held touch, as a mouse click on the track does */
  function createAt(event: PointerEvent, track: string, el: HTMLElement) {
    const size = options.size?.()

    if (size === undefined) {
      return
    }

    const min = options.min?.() ?? 0
    const max = options.max?.() ?? 100
    const step = options.step?.() ?? 1
    const rect = el.getBoundingClientRect()
    const fraction = options.axis === 'x'
      ? (event.clientX - rect.left) / rect.width
      : (event.clientY - rect.top) / rect.height
    const at = min + Math.floor(fraction * (max - min) / step) * step
    const start = Math.max(min, Math.min(at, max - size))
    const span = options.create?.({ id: '', track, start, end: start + size })

    if (span) {
      commit([...state.value.spans, span], { reason: 'drag', event, id: span.id, action: 'draw' })
    }
  }

  const api = createSpans<EventCalendarSpansState<S>, S>(
    { store: store as any, onDestroy: cleanup => cleanups.push(cleanup) },
    {
      ...options,
      overlap: true,
      key: 'spans',
      draft: 'draft',
      set: commit,
    },
  )

  /** The spans as they show now, a dragged one included */
  const shown = computed(() => api.spans(state.value))

  return { api, state, shown, createAt }
}
