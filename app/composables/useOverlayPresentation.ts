import type { MaybeRefOrGetter } from 'vue'
import { BREAKPOINTS } from '../constants/breakpoints'
import { isTouchPrimary, shouldAutofocus } from '../utils/should-autofocus'

export type OverlayPresentation = 'popover' | 'dialog' | 'sheet'
export type OverlayKind = 'menu' | 'picker' | 'combobox' | 'confirm' | 'editor'

export type UseOverlayPresentationOptions = {
  /** Component overlay category determines default compact presentation */
  kind?: MaybeRefOrGetter<OverlayKind>
  /** Minimum viewport width (px or breakpoint key) required for anchored popover */
  minPopoverWidth?: MaybeRefOrGetter<keyof typeof BREAKPOINTS | number>
  /** Minimum visual viewport height (px) required for anchored popover */
  minPopoverHeight?: MaybeRefOrGetter<number>
  /** When true, freezes presentation while open to prevent mid-interaction desync or unmount */
  isOpen?: MaybeRefOrGetter<boolean>
  /** Preferred compact presentation when popover is unsafe ('dialog' | 'sheet') */
  compactAs?: MaybeRefOrGetter<'dialog' | 'sheet'>
}

// Minimum visual viewport height where an anchored popover above/below a centered trigger
// has sufficient usable room (plus room above a touch keyboard when applicable).
export const MIN_POPOVER_HEIGHT_DESKTOP = 420
export const MIN_POPOVER_HEIGHT_TOUCH = 720

export function useOverlayPresentation(options: UseOverlayPresentationOptions = {}) {
  const uiStore = useUIStore()
  const isMounted = ref(false)

  // Track visualViewport (falls back to window.inner* / SSR viewport guess)
  const viewportWidth = ref(uiStore.width)
  const viewportHeight = ref(uiStore.height)

  function syncViewport() {
    if (!import.meta.client) {
      return
    }

    const vv = window.visualViewport
    viewportWidth.value = Math.round(vv?.width ?? window.innerWidth)
    viewportHeight.value = Math.round(vv?.height ?? window.innerHeight)
  }

  if (import.meta.client) {
    useEventListener(window, 'resize', syncViewport)
    useEventListener(window.visualViewport, 'resize', syncViewport)
  }

  const isTouch = computed(() => isTouchPrimary(uiStore.lastPointerDownType))

  const resolvedMinWidth = computed(() => {
    const raw = toValue(options.minPopoverWidth) ?? 'sm'

    return typeof raw === 'number' ? raw : BREAKPOINTS[raw]
  })

  const resolvedMinHeight = computed(() => {
    const custom = toValue(options.minPopoverHeight)

    if (!isNil(custom)) {
      return custom
    }

    return isTouch.value ? MIN_POPOVER_HEIGHT_TOUCH : MIN_POPOVER_HEIGHT_DESKTOP
  })

  const livePresentation = computed<OverlayPresentation>(() => {
    const compact = toValue(options.compactAs) ?? (toValue(options.kind) === 'combobox' ? 'sheet' : 'dialog')

    if (!isMounted.value) {
      return compact
    }

    const tooNarrow = viewportWidth.value < resolvedMinWidth.value
    const tooShort = viewportHeight.value < resolvedMinHeight.value

    if (tooNarrow || tooShort) {
      return compact
    }

    return 'popover'
  })

  // Freeze presentation for the lifetime of an open session so orientation flips or
  // virtual-keyboard resizes never unmount live state or desync from @ui-sdk.
  const lockedPresentation = ref<OverlayPresentation | null>(null)

  watch(
    () => !!toValue(options.isOpen),
    open => {
      if (open) {
        syncViewport()
        lockedPresentation.value = isMounted.value ? livePresentation.value : null
      } else {
        lockedPresentation.value = null
      }
    },
    { flush: 'sync' },
  )

  onMounted(() => {
    isMounted.value = true
    syncViewport()

    if (toValue(options.isOpen)) {
      lockedPresentation.value = livePresentation.value
    }
  })

  const presentation = computed<OverlayPresentation>(() => {
    return lockedPresentation.value ?? livePresentation.value
  })

  const isPopover = computed(() => presentation.value === 'popover')
  const isDialog = computed(() => presentation.value === 'dialog')
  const isSheet = computed(() => presentation.value === 'sheet')
  const isCompact = computed(() => !isPopover.value)

  // Dedicated focus policy decoupled from overlay geometry
  const allowAutofocus = computed(() => {
    void viewportWidth.value
    void viewportHeight.value

    return shouldAutofocus(uiStore.lastPointerDownType)
  })

  return {
    presentation,
    livePresentation,
    isPopover,
    isDialog,
    isSheet,
    isCompact,
    isTouch,
    allowAutofocus,
    viewportWidth,
    viewportHeight,
  }
}
