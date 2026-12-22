import type { MaybeRefOrGetter } from 'vue'
import { BREAKPOINTS } from '../constants/breakpoints'
import { isContentSizedFrame } from '../utils/content-sized-frame'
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

// Created on first mount and disposed with the last overlay. Measuring visualViewport
// can force layout, so share both the initial read and the resize listeners.
const useSharedViewport = createSharedComposable(() => {
  const size = shallowReactive({ width: 0, height: 0 })

  function sync() {
    if (isContentSizedFrame.value) {
      size.width = window.screen.width
      size.height = window.screen.height

      return
    }

    const vv = window.visualViewport
    size.width = Math.round(vv?.width ?? window.innerWidth)
    size.height = Math.round(vv?.height ?? window.innerHeight)
  }

  watch(isContentSizedFrame, sync, { immediate: true, flush: 'sync' })
  useEventListener(window, 'resize', sync)
  useEventListener(window.visualViewport, 'resize', sync)

  return { size, sync }
})

export function useOverlayPresentation(options: UseOverlayPresentationOptions = {}) {
  const uiStore = useUIStore()
  const isMounted = ref(false)
  const viewportWidth = ref(uiStore.width)
  const viewportHeight = ref(uiStore.height)
  let syncViewport: (() => void) | undefined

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
        syncViewport?.()
        lockedPresentation.value = isMounted.value ? livePresentation.value : null
      } else {
        lockedPresentation.value = null
      }
    },
    { flush: 'sync' },
  )

  onMounted(() => {
    const viewport = useSharedViewport()
    syncViewport = viewport.sync

    // Keep per-overlay writable refs and update them before an opening overlay locks.
    watchSyncEffect(() => {
      viewportWidth.value = viewport.size.width
      viewportHeight.value = viewport.size.height
    })
    isMounted.value = true

    if (toValue(options.isOpen)) {
      syncViewport()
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
