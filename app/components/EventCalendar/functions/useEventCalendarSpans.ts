import { createSpans } from '@ui-sdk/core'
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
 * new spans into the store at once (before the `v-model` round trip), so a dropped span doesn't flash back for a frame
 */
export function useEventCalendarSpans<S extends Span>(
  source: () => S[],
  options: Omit<SpansOptions<EventCalendarSpansState<S>, S>, 'key' | 'draft' | 'set'> & {
    set: (value: S[], details: Parameters<SpansOptions<EventCalendarSpansState<S>, S>['set']>[1]) => boolean
  },
) {
  const state = shallowRef<EventCalendarSpansState<S>>({ spans: source(), draft: null })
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

      state.value = { ...state.value, ...patch }
      listeners.forEach(listener => listener(false, false, changed))
    },
    subscribe(listener: Listener) {
      listeners.add(listener)

      return () => listeners.delete(listener)
    },
  }

  const cleanups: Array<() => void> = []

  onScopeDispose(() => {
    cleanups.splice(0).forEach(cleanup => cleanup())
    listeners.clear()
  })

  watch(source, spans => store.set({ spans }), { flush: 'sync' })

  const api = createSpans<EventCalendarSpansState<S>, S>(
    { store: store as any, onDestroy: cleanup => cleanups.push(cleanup) },
    {
      ...options,
      key: 'spans',
      draft: 'draft',
      set: (value, details) => {
        const before = state.value.spans
        const accepted = options.set(value, details)

        // The model may already have come back through `source` (a synchronous v-model); its spans win over `value`,
        // whose ids may be stale (a drawn span, a bar that moved to another week)
        if (accepted && state.value.spans === before) {
          store.set({ spans: value })
        }

        return accepted
      },
    },
  )

  /** The spans as they show now, a dragged one included */
  const shown = computed(() => api.spans(state.value))

  return { api, state, shown }
}
