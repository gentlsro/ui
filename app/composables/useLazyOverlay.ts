// @vapor-ready: refs and DOM element getters only, no implicit component instance

export type ILazyOverlay = {
  isOpen?: boolean
  show: () => void
  hide: (force?: boolean) => void
}

type ILazyOverlayOptions = {
  /**
   * The overlay's template ref: set once its code has loaded and it has mounted. Annotate the getter's return type when
   * the overlay's own props read `isOpen`; the two types would wait for each other otherwise
   */
  overlay: () => ILazyOverlay | null | undefined

  /** The element that opens it: a press inside it does not dismiss an opening that still loads */
  anchor: () => HTMLElement | null | undefined
}

/** Not in a closed Drawer (its content stays mounted), a Dialog or Menu that is leaving, or hidden otherwise */
function isOnOpenSurface(el: HTMLElement) {
  return !el.closest('.drawer:not(.is-open), .floating-element[data-state="closed"]')
    && el.checkVisibility({ visibilityProperty: true })
}

/**
 * Opens an overlay whose code loads on the first opening. Render it as `<LazyX v-if="isMounted" ref="…">` and open it
 * with `show()`: the opening waits for the code, and until then it can be dismissed as an open overlay can (Escape, a
 * press outside, `$hide()`, `hide()`)
 *
 * @example
 * const menuEl = useTemplateRef('menuEl')
 * const { isMounted, show } = useLazyOverlay({ overlay: () => menuEl.value, anchor: () => buttonEl.value })
 */
type Deferred<T> = { promise: Promise<T>, resolve: (value: T) => void }

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(r => {
    resolve = r
  })

  return { promise, resolve }
}

export function useLazyOverlay(options: ILazyOverlayOptions) {
  const opening = shallowRef<Deferred<boolean>>()

  // (a dismissed opening unmounts the boundary, so the next one also retries code that failed to load)
  const isMounted = computed(() => !!opening.value || !!options.overlay())
  const isOpen = computed(() => !!opening.value || !!options.overlay()?.isOpen)

  /** Resolves with whether the overlay opened (`false`: dismissed, or its opener hidden, while it loaded) */
  function show() {
    const overlay = options.overlay()

    if (overlay && !opening.value) {
      overlay.show()

      return Promise.resolve(true)
    }

    opening.value ??= deferred<boolean>()

    return opening.value.promise
  }

  /** Dismisses an opening that still loads; does nothing to an open overlay */
  function cancel() {
    opening.value?.resolve(false)
    opening.value = undefined
  }

  function hide(force?: boolean) {
    if (opening.value) {
      cancel()
    } else {
      options.overlay()?.hide(force)
    }
  }

  watch(options.overlay, async overlay => {
    const current = opening.value

    if (!overlay || !current) {
      return
    }

    // A MenuProxy chooses between its Menu and its Dialog once mounted
    await nextTick()

    if (opening.value === current) {
      const anchor = options.anchor()

      // What it was opened from may have closed meanwhile
      if (anchor && !isOnOpenSurface(anchor)) {
        cancel()

        return
      }

      opening.value = undefined
      overlay.show()
      current.resolve(true)
    }
  }, { flush: 'post' })

  useLayer({
    el: () => opening.value && options.anchor(),
    onDismiss: cancel,
    hideable: { type: 'menu', hide: cancel, isPending: true },
  })

  onScopeDispose(cancel)

  return { isMounted, isOpen, show, hide, cancel }
}
