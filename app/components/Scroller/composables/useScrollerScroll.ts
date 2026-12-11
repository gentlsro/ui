// @vapor-ready
export function useScrollerScroll(onScrolled: (position: number) => void, axis: 'x' | 'y') {
  // Layout
  const scrollEl = ref<HTMLDivElement>()

  const { arrivedState: measuredArrivedState, x, y, measure } = useScroll(scrollEl)

  // Until it is measured (on the server, and while hydrating) the content counts as fitting: `useScroll` starts
  // with the end edges not reached, which drew an end arrow and fade over content that fits
  const isMeasured = ref(false)

  const arrivedState = reactive({
    get left() {
      return !isMeasured.value || measuredArrivedState.left
    },
    get right() {
      return !isMeasured.value || measuredArrivedState.right
    },
    get top() {
      return !isMeasured.value || measuredArrivedState.top
    },
    get bottom() {
      return !isMeasured.value || measuredArrivedState.bottom
    },
  })

  onMounted(() => {
    measure()
    isMeasured.value = true
  })

  // The content can change size while the scroller keeps its own (items loaded
  // or filtered out), and only a scroll would otherwise refresh the edges
  const contentEls = shallowRef<HTMLElement[]>([])

  function updateContentEls() {
    const children = [...scrollEl.value?.children ?? []]

    contentEls.value = children.filter(child => child instanceof HTMLElement)
  }

  watch(scrollEl, updateContentEls)
  useMutationObserver(scrollEl, updateContentEls, { childList: true })
  // Edge controls can resize the scroller's ancestors. Measuring children
  // inside ResizeObserver would toggle those controls during the same delivery
  // loop (for example a Table header switching to cards on owner remount).
  const contentResizeTask = useRafTask<void>(measure)
  useResizeObserver(contentEls, () => contentResizeTask.schedule())

  const isOverflown = computed(() => axis === 'x'
    ? !arrivedState.left || !arrivedState.right
    : !arrivedState.top || !arrivedState.bottom)

  // Scrolling
  let btnScrollSpeed = 4
  let btnScrollDirection: 'x' | 'y' = axis

  function handleScroll(distance: number, direction: 'x' | 'y') {
    if (direction === 'x') {
      scrollEl.value?.scrollBy({ left: distance, behavior: 'auto' })
    } else {
      scrollEl.value?.scrollBy({ top: distance, behavior: 'auto' })
    }
  }

  // Via wheel: a vertical wheel scrolls the horizontal scroller sideways, except
  // over content that scrolls vertically itself, which keeps the native scroll
  function handleWheel(ev: WheelEvent) {
    const el = scrollEl.value

    if (!el || ev.deltaX || !ev.deltaY || ev.ctrlKey || isInsideVerticalScroll(ev, el)) {
      return
    }

    const maxLeft = el.scrollWidth - el.clientWidth
    const isAtEdge = ev.deltaY > 0 ? el.scrollLeft >= maxLeft - 1 : el.scrollLeft <= 0

    if (isAtEdge) {
      return
    }

    el.scrollBy({ left: getWheelDistance(ev, el), behavior: 'auto' })
    ev.stopPropagation()
    ev.preventDefault()
  }

  // Via buttons
  let isHoldingBtn = false
  let didRafScroll = false

  const { pause, resume } = useRafFn(({ delta }) => {
    // Preserve the old acceleration (4→16 px per 5 ms) independently of refresh rate.
    const elapsed = Math.min(delta, 64)
    // The first frame of a hold has no elapsed time and scrolls nothing: a click whose release comes after it
    // still has to take its single step
    if (!elapsed) {
      return
    }

    didRafScroll = true
    handleScroll(btnScrollSpeed * elapsed / 5, btnScrollDirection)
    btnScrollSpeed = Math.max(-16, Math.min(16, btnScrollSpeed * 1.02 ** (elapsed / 5)))
  }, { immediate: false })

  // The click that ends a pointer press lands on the arrow or, when the inside
  // arrow unmounted at the edge mid-hold, on a common ancestor. Either way it
  // must not reach a parent control (FileInput chooser, Selector menu), so it
  // is swallowed at the window before anything sees it. Keyboard and
  // programmatic clicks (`detail` 0) pass through to `handleKeyboardClick`.
  function swallowClick(event: MouseEvent) {
    if (event.detail === 0) {
      return
    }

    event.preventDefault()
    event.stopPropagation()
    disarmClickSwallow()
  }

  // Tracked so scope disposal during SSR never touches `window`
  let isClickSwallowArmed = false

  function disarmClickSwallow() {
    if (!isClickSwallowArmed) {
      return
    }

    isClickSwallowArmed = false
    window.removeEventListener('click', swallowClick, true)
    window.removeEventListener('pointerdown', disarmClickSwallow, true)
  }

  function handleScrollViaBtn(
    increment: boolean,
    direction: 'x' | 'y',
    event: PointerEvent,
  ) {
    // Only the primary button holds; a context-menu press could otherwise
    // lose its pointerup and keep scrolling
    if (event.button !== 0) {
      return
    }

    // A release outside the window clicks nothing; the next press disarms
    disarmClickSwallow()
    isClickSwallowArmed = true
    window.addEventListener('click', swallowClick, true)
    window.addEventListener('pointerdown', disarmClickSwallow, true)

    isHoldingBtn = true
    didRafScroll = false
    btnScrollSpeed = increment ? 4 : -4
    btnScrollDirection = direction
    resume()
  }

  function stopHold() {
    pause()
    if (isHoldingBtn) {
      isHoldingBtn = false
      if (!didRafScroll) {
        handleScroll(btnScrollSpeed > 0 ? 80 : -80, btnScrollDirection)
      }
    }
  }

  // No click follows a cancelled pointer (a touch the browser takes over)
  function cancelHold() {
    isHoldingBtn = false
    didRafScroll = false
    pause()
    disarmClickSwallow()
  }

  // Keyboard activation emits a click without a pointer event. Advance once,
  // keeping pointer holds on their existing animation-frame path.
  function handleKeyboardClick(event: MouseEvent, increment: boolean) {
    if (event.detail === 0) {
      handleScroll(increment ? 80 : -80, axis)
    }
  }

  useEventListener('pointerup', stopHold)
  useEventListener('pointercancel', cancelHold)
  useEventListener('blur', cancelHold)
  onScopeDispose(cancelHold)

  watch(axis === 'x' ? x : y, onScrolled)

  // An inside arrow unmounts at its edge. Removing the focused arrow drops
  // keyboard focus to <body>, so it moves to the content or the other arrow.
  // A sync watcher sees the focus before the render removes the arrow; a post
  // watcher moves it once the render is done.
  let focusedArrow: HTMLElement | undefined

  function rememberArrowFocus(isArrived: boolean) {
    const content = scrollEl.value
    const active = isArrived && content ? document.activeElement : null

    if (
      active instanceof HTMLElement
      && content?.parentElement?.contains(active)
      && !content.contains(active)
    ) {
      focusedArrow = active
    }
  }

  function restoreArrowFocus() {
    const arrow = focusedArrow
    const content = scrollEl.value
    const root = content?.parentElement

    focusedArrow = undefined

    if (!arrow || arrow.isConnected || !content || !root) {
      return
    }

    content.focus({ preventScroll: true })

    if (document.activeElement !== content) {
      root.querySelector<HTMLElement>(':scope > .arrow button')
        ?.focus({ preventScroll: true })
    }
  }

  const [startEdge, endEdge] = axis === 'x'
    ? ['left', 'right'] as const
    : ['top', 'bottom'] as const

  watch(() => arrivedState[startEdge], rememberArrowFocus, { flush: 'sync' })
  watch(() => arrivedState[endEdge], rememberArrowFocus, { flush: 'sync' })
  watch(
    () => [arrivedState[startEdge], arrivedState[endEdge]],
    restoreArrowFocus,
    { flush: 'post' },
  )

  return {
    x,
    y,
    scrollEl,
    arrivedState,
    isOverflown,
    measure,
    handleScroll,
    handleWheel,
    handleScrollViaBtn,
    handleKeyboardClick,
  }
}

function isInsideVerticalScroll(ev: WheelEvent, scrollEl: HTMLElement) {
  let el = ev.target instanceof Element ? ev.target : null

  while (el && el !== scrollEl) {
    if (el.scrollHeight > el.clientHeight + 1) {
      const { overflowY } = getComputedStyle(el)

      if (['auto', 'scroll', 'overlay'].includes(overflowY)) {
        return true
      }
    }

    el = el.parentElement
  }

  return false
}

function getWheelDistance(ev: WheelEvent, scrollEl: HTMLElement) {
  if (ev.deltaMode === WheelEvent.DOM_DELTA_LINE) {
    return ev.deltaY * 16
  }

  if (ev.deltaMode === WheelEvent.DOM_DELTA_PAGE) {
    return ev.deltaY * scrollEl.clientWidth
  }

  return ev.deltaY
}
