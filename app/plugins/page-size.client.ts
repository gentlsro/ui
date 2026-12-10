export default defineNuxtPlugin(() => {
  const uiStore = useUIStore()
  const { isActiveElementInput } = uiStore
  const { viewportWidthCookie, viewportHeightCookie } = storeToRefs(uiStore)

  const { isMobile } = useDevice()

  const setSize = (w: number, h: number) => {
    document.documentElement.style.setProperty('--page-width', `${w}px`)
    document.documentElement.style.setProperty('--page-height', `${h}px`)

    viewportWidthCookie.value = w
    viewportHeightCookie.value = h
  }

  const setViewportSize = () => {
    if (isActiveElementInput() && isMobile) {
      return
    }

    setSize(window.innerWidth, window.innerHeight)
  }

  // `dvh` / `keyboard-inset-*` do not shrink for the iOS virtual keyboard.
  // `visualViewport` does, so keep a CSS copy for overlays and pickers.
  let lastVisualViewport: {
    height: number
    width: number
    offsetTop: number
    offsetLeft: number
  } | undefined

  const setVisualViewportSize = () => {
    const visualViewport = window.visualViewport
    const next = {
      height: visualViewport?.height ?? window.innerHeight,
      width: visualViewport?.width ?? window.innerWidth,
      offsetTop: visualViewport?.offsetTop ?? 0,
      offsetLeft: visualViewport?.offsetLeft ?? 0,
    }

    if (
      lastVisualViewport
      && lastVisualViewport.height === next.height
      && lastVisualViewport.width === next.width
      && lastVisualViewport.offsetTop === next.offsetTop
      && lastVisualViewport.offsetLeft === next.offsetLeft
    ) {
      return
    }

    lastVisualViewport = next
    const root = document.documentElement

    root.style.setProperty('--visual-viewport-height', `${next.height}px`)
    root.style.setProperty('--visual-viewport-width', `${next.width}px`)
    root.style.setProperty('--visual-viewport-offset-top', `${next.offsetTop}px`)
    root.style.setProperty('--visual-viewport-offset-left', `${next.offsetLeft}px`)
  }

  setViewportSize()
  setVisualViewportSize()
  useEventListener(window, 'resize', setViewportSize)
  useEventListener(window, 'resize', setVisualViewportSize)
  useEventListener(window.visualViewport, 'resize', setVisualViewportSize)
  useEventListener(window.visualViewport, 'scroll', setVisualViewportSize)
})
