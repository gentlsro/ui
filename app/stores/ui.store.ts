import { createVNode, render } from 'vue'
import { defu } from 'defu'
import { klona } from 'klona/full'
import { skipHydrate } from 'pinia'
import type { CSSProperties } from 'vue'
import { uiConfig } from '$uiConfig'

// Types
import type { IUIState } from '../types/ui-state.type'

export const useUIStore = defineStore('__ui', () => {
  const { getLastFloatingUI } = useFloatingUIUtils()

  // State
  const isInitialized = ref(false)
  const lastKeydownEvent = ref<KeyboardEvent>()
  const hasUserLeftPage = usePageLeave()

  const getDefaultUIState = () => defu(uiConfig.misc.uiState, {
    form: {
      confirmation: {
        enabled: uiConfig.form.confirmationInit.enabled,
        required: uiConfig.form.confirmationInit.required,
        editable: uiConfig.form.confirmationInit.editable,
      },
    },
  })

  const uiState = useCookie<IUIState>('__ui', {
    default: getDefaultUIState,
    domain: usePreferenceCookieDomain(),
    watch: true,
  })

  // NOTE: `default` only covers the initial read; the cookie ref still becomes
  // `null`/`undefined` when the cookie is deleted or changed elsewhere (cookieStore
  // / BroadcastChannel sync, `refreshCookie`), so we restore the default synchronously
  // to keep `uiState.value` safe to dereference for every reader
  watch(uiState, state => {
    if (isNil(state)) {
      // Cloned, as `defu` keeps references into `uiConfig` ~ writing a preference
      // would otherwise change the configured defaults
      uiState.value = klona(getDefaultUIState())
    }
  }, { flush: 'sync' })

  function setState(state: Partial<IUIState>, extend = true) {
    if (extend) {
      const uiStateMerged = merge(uiState.value, state)

      uiState.value = uiStateMerged
    } else {
      uiState.value = state as IUIState
    }
  }

  // Viewport
  const {
    viewportWidthCookie,
    viewportHeightCookie,
    height,
    width,
  } = useViewport()

  // Temporary component
  // Usage: When we need to render a component temporarily to calculate its
  // dimensions (e.g. table cell), we can use this
  function setTempComponent(component: any, style?: CSSProperties) {
    const { vueApp } = useNuxtApp()

    const el = document.createElement('div')
    el.id = 'tempComponent'
    el.style.position = 'fixed'
    el.style.top = '80px'
    el.style.right = '80px'

    document.body.appendChild(el)

    const vnode = createVNode(component, { style })
    vnode.appContext = vueApp._context

    render(vnode, el)

    return () => {
      render(null, el)
      el.remove()
    }
  }

  // Events history
  const lastPointerDownEvent = ref<PointerEvent>()
  const lastPointerDownEl = ref<HTMLElement>()
  const lastPointerDownType = ref<string>()
  const lastPasteEvent = ref<ClipboardEvent>()

  if (!isInitialized.value && import.meta.client) {
    document.documentElement.addEventListener('pointerdown', ev => {
      lastPointerDownEvent.value = ev
      lastPointerDownEl.value = ev.target as HTMLElement
      lastPointerDownType.value = ev.pointerType
    })

    document.documentElement.addEventListener('keydown', ev => {
      lastKeydownEvent.value = ev
    })

    document.documentElement.addEventListener('paste', ev => {
      lastPasteEvent.value = ev
    })

    // Floating UI tracking
    useMutationObserver(document.body, () => {
      isAnyFloatingUIOpen.value = !!getLastFloatingUI()
    }, { childList: true })

    isInitialized.value = true
  }

  const isAnyFloatingUIOpen = ref(false)

  // A focus the UI gives on its own (a dialog that opens): the field takes it without opening its picker
  const isFocusingQuietly = ref(false)

  function focusQuietly(el: HTMLElement) {
    isFocusingQuietly.value = true
    el.focus({ preventScroll: true })
    isFocusingQuietly.value = false
  }

  // Active element
  const activeElement = useActiveElement()

  function isActiveElementInput() {
    return !!(
      activeElement.value?.tagName === 'INPUT'
      || activeElement.value?.tagName === 'TEXTAREA'
      || activeElement.value?.contentEditable !== 'inherit'
      || activeElement.value?.role === 'textbox' // For Monaco editor
    )
  }

  return {
    // State
    uiState,
    hasUserLeftPage,
    isFocusingQuietly,
    lastKeydownEvent,
    lastPointerDownEvent,
    lastPointerDownEl,
    lastPointerDownType,
    lastPasteEvent,

    // Viewport
    viewportWidthCookie,
    viewportHeightCookie,
    height,
    width,

    setState: skipHydrate(setState),
    focusQuietly: skipHydrate(focusQuietly),

    // Active element
    activeElement,
    isActiveElementInput: skipHydrate(isActiveElementInput),

    // Floating UI
    isAnyFloatingUIOpen,

    // Temporary component
    setTempComponent: skipHydrate(setTempComponent),
  }
})
