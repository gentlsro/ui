import type { PositionOptions } from '@ui-sdk/core'
import type { CSSProperties } from 'vue'

// Types
import type { IMenuProps } from '../types/menu-props.type'

// Functions
import { menuResetUplift } from '../functions/menu-uplift'
import { getElementSize } from '#layers/utilities/app/functions/get-element-size'

// Store
import { useMenuStore } from '../store/menu.store'

export function useMenu(payload: {
  menuProps: IMenuProps
  getHost: () => HTMLElement | null | undefined
  onHide: () => void

  /**
   * The element the `#trigger` slot rendered, found after mount; it is the
   * trigger and the reference unless `target` / `referenceTarget` say otherwise
   */
  getTriggerSlotEl?: () => HTMLElement | null | undefined
}) {
  const { menuProps, getHost, onHide, getTriggerSlotEl } = payload
  let removeTriggerListener: (() => void) | undefined
  const virtualSyncFrames = new Set<number>()
  const isMounted = ref(false)

  // Utils
  const { getElement } = useFloatingUIUtils()

  const triggerSlotEl = shallowRef<HTMLElement | null>()

  const resolvedTrigger = computed(() => {
    const parentEl = getHost() ?? undefined

    // (the host only scopes a selector `target`, it is never the trigger itself)
    return getElement({ elRef: menuProps.target ?? triggerSlotEl.value, parentEl })
  })

  const resolvedReference = computed(() => {
    const parentEl = getHost() ?? undefined

    return getElement({ elRef: menuProps.referenceTarget ?? triggerSlotEl.value ?? menuProps.target, parentEl })
  })

  /**
   * Refreshes the `referenceEl` and `triggerEl`
   */
  function refreshAnchors() {
    if (!isMounted.value) {
      return
    }

    // The `#trigger` slot may have rendered a new element since the last refresh
    triggerSlotEl.value = getTriggerSlotEl?.()

    removeTriggerListener?.()
    removeTriggerListener = undefined

    // Assign the elements
    triggerEl.value = resolvedTrigger.value
    referenceEl.value = resolvedReference.value

    if (referenceEl.value && referenceEl.value instanceof Element) {
      referenceEl.value.classList.add('has-menu')
    }

    // Add event listeners when not using the `manual` mode
    if (!menuProps.manual && triggerEl.value instanceof Element) {
      const target = triggerEl.value
      const event = menuProps.trigger ?? 'click'
      target.addEventListener(event, toggle)
      // (a context menu opens on a long press too, where iOS fires no `contextmenu`)
      const unbindTouch = event === 'contextmenu' && target instanceof HTMLElement
        ? bindTouchContextMenu(target)
        : undefined

      removeTriggerListener = () => {
        target.removeEventListener(event, toggle)
        unbindTouch?.()
      }
    }
  }

  // Watch for element changes to refresh the anchors
  watch([
    resolvedTrigger,
    resolvedReference,
    () => menuProps.trigger,
    () => menuProps.manual,
    getHost,
  ], () => refreshAnchors(), { flush: 'post' })

  // Store
  const { lastPointerDownEvent } = storeToRefs(useUIStore())
  const {
    model,
    referenceEl,
    triggerEl,
    floatingReferenceEl,
    floatingEl,
    arrowEl,
    zIndex,

    // Virtual
    isVirtual,
    virtualEl,
    virtualDimensions,
  } = useMenuStore()

  // State
  const debouncedModel = ref(model.value)
  const isChangeForced = ref(false)

  // Escape returns the focus to the trigger once the menu has left
  let isFocusReturnPending = false

  // Model handling
  const modelHandler = computed({
    get: () => model.value,
    set: async val => {
      let shouldContinue = true

      if (!val && !isChangeForced.value) {
        shouldContinue = (await menuProps.beforeHideFnc?.()) ?? true
      }

      if (shouldContinue) {
        model.value = val
      } else {
        isFocusReturnPending = false
        bounce()
      }

      isChangeForced.value = false
    },
  })

  function toggle(ev?: Event) {
    const isContextMenu = ev?.type === 'contextmenu'

    if (isContextMenu) {
      ev?.preventDefault()
    }

    if (model.value && menuProps.persistent) {
      bounce()

      return
    }

    // Through the guarded setter: closing from the trigger runs `beforeHideFnc` and respects `persistent`
    modelHandler.value = !model.value
  }

  function hide(ignorePersistent = true) {
    if (menuProps.persistent && !ignorePersistent) {
      isFocusReturnPending = false
      bounce()

      return
    }

    modelHandler.value = false
  }

  /**
   * Escape closes a persistent menu (unless focus is in an input) while still running `beforeHideFnc`.
   */
  function hideOnEscape(ignorePersistent = true) {
    isFocusReturnPending = true
    hide(ignorePersistent)
  }

  /**
   * Focuses the element that toggles the menu, unless the focus moved elsewhere meanwhile
   * (the consumer focused its own control, or the user tabbed on)
   */
  function returnFocusToTrigger() {
    const trigger = triggerEl.value
    const activeEl = document.activeElement
    const isFocusLost = !activeEl || activeEl === document.body

    // Only a trigger the menu listens to; a manual menu's host element is not necessarily what opened it
    if (isFocusLost && removeTriggerListener && trigger instanceof HTMLElement && trigger.isConnected) {
      restoreFocus(trigger)
    }
  }

  function commitHide() {
    const shouldReturnFocus = isFocusReturnPending
    isFocusReturnPending = false

    if (model.value) {
      return
    }

    debouncedModel.value = false

    menuResetUplift({ referenceEl: referenceEl.value })

    onHide()

    if (shouldReturnFocus) {
      returnFocusToTrigger()
    }
  }

  // Create a virtual element on show
  whenever(model, () => {
    if (!isVirtual.value) {
      return null
    }

    calculateVirtualElement()
  })

  /**
   * A virtual menu with `virtualDimensions` (a movable window) sits at its `x` / `y`, kept inside the
   * viewport. It's not placed against anything, so it never flips the way an anchored menu does
   */
  const isPlacedByDimensions = computed(() => isVirtual.value && !!virtualDimensions.value)

  function clampToViewport(dimensions: { x?: number | null, y?: number | null, w?: number | null, h?: number | null }) {
    const maxX = window.innerWidth - (dimensions.w ?? 0)
    const maxY = window.innerHeight - (dimensions.h ?? 0)

    return {
      x: Math.max(Math.min(dimensions.x ?? 0, maxX), 0),
      y: Math.max(Math.min(dimensions.y ?? 0, maxY), 0),
    }
  }

  /** Stores the size the menu rendered at and its position kept inside the viewport */
  function syncVirtualDimensions() {
    const frame = requestAnimationFrame(() => {
      virtualSyncFrames.delete(frame)
      const element = floatingEl.value
      if (!element?.isConnected || !virtualDimensions.value) {
        return
      }

      const { total } = getElementSize(
        element,
        { includeBorder: true, includePadding: true, includeMargin: true },
      )
      const current = virtualDimensions.value
      const w = current.w || total.width
      const h = current.h || total.height
      const { x, y } = clampToViewport({ ...current, w, h })

      if (current.x !== x || current.y !== y || current.w !== w || current.h !== h) {
        virtualDimensions.value = { ...current, x, y, w, h }
      }
    })
    virtualSyncFrames.add(frame)
  }

  function calculateVirtualElement() {
    if (!isVirtual.value) {
      return
    }

    if (isPlacedByDimensions.value) {
      const hasX = !isNil(virtualDimensions.value?.x)
      const hasY = !isNil(virtualDimensions.value?.y)

      // Without a position yet, it opens at the last pointer press
      if ((!hasX || !hasY) && lastPointerDownEvent.value && virtualDimensions.value) {
        const { clientX, clientY } = lastPointerDownEvent.value

        virtualDimensions.value = {
          ...virtualDimensions.value,
          x: hasX ? virtualDimensions.value.x : clientX,
          y: hasY ? virtualDimensions.value.y : clientY,
        }
      }

      syncVirtualDimensions()

      return
    }

    // A context menu opens at the last pointer press
    if (lastPointerDownEvent.value) {
      const { clientX, clientY } = lastPointerDownEvent.value

      virtualEl.value = { x: clientX, y: clientY }
    }
  }

  const dimensionsStyles = computed((): CSSProperties => {
    if (!isPlacedByDimensions.value || !virtualDimensions.value) {
      return {}
    }

    const { x, y } = clampToViewport(virtualDimensions.value)
    const styles: CSSProperties = { position: 'fixed', margin: '0', left: `${x}px`, top: `${y}px` }

    return styles
  })

  // Placement against the reference (or the pointer, for a context menu)
  const COLLISION_PADDING = 8

  /**
   * Where `cover` (centred on the reference) or `matchHeight` (level with it) puts the menu's top edge,
   * kept inside the viewport so it never flips
   */
  function getCoveringTop(anchorRect: DOMRect, menuHeight: number) {
    if (menuProps.matchHeight) {
      return anchorRect.y
    }

    const centred = anchorRect.y + anchorRect.height / 2 - menuHeight / 2
    const maxTop = window.innerHeight - menuHeight - COLLISION_PADDING

    return Math.max(Math.min(centred, maxTop), COLLISION_PADDING)
  }

  const OPPOSITE_SIDE = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' } as const

  /** Whether the menu fits on `side` of the reference, or on the side it flips to */
  function hasRoom(side: keyof typeof OPPOSITE_SIDE, anchorRect: DOMRect, element: HTMLElement) {
    const { sideOffset } = resolveOffset(menuProps.offset)
    const room = {
      top: anchorRect.top,
      bottom: window.innerHeight - anchorRect.bottom,
      left: anchorRect.left,
      right: window.innerWidth - anchorRect.right,
    }
    const needed = (side === 'left' || side === 'right' ? element.offsetWidth : element.offsetHeight)
      + sideOffset + COLLISION_PADDING

    return room[side] >= needed || room[OPPOSITE_SIDE[side]] >= needed
  }

  /** The asked placement, or the first of `fallbackPlacements` with room when neither of its sides has any */
  function resolvePlacement() {
    const anchorEl = referenceEl.value
    const element = floatingEl.value
    const fallbacks = menuProps.fallbackPlacements

    if (!fallbacks?.length || isVirtual.value || !(anchorEl instanceof Element) || !element) {
      return menuProps.placement
    }

    const anchorRect = anchorEl.getBoundingClientRect()
    const candidates = [menuProps.placement ?? 'bottom', ...fallbacks]

    return candidates.find(placement => hasRoom(parsePlacement(placement).side, anchorRect, element))
      ?? menuProps.placement
  }

  function getPositionOptions(): PositionOptions {
    const { side, align } = parsePlacement(resolvePlacement())
    const options: PositionOptions = {
      side,
      align,
      ...resolveOffset(menuProps.offset),
      collisionPadding: COLLISION_PADDING,
      arrow: menuProps.noArrow || isVirtual.value ? undefined : () => arrowEl.value,
      arrowPadding: 8,
    }

    const anchorEl = referenceEl.value
    const element = floatingEl.value

    if (isVirtual.value || !(menuProps.cover || menuProps.matchHeight) || !(anchorEl instanceof Element) || !element) {
      return options
    }

    // `cover` and `matchHeight` move the menu over its reference: an offset towards it does that
    const anchorRect = anchorEl.getBoundingClientRect()
    const top = getCoveringTop(anchorRect, element.offsetHeight)

    if (side === 'left' || side === 'right') {
      return { ...options, align: 'start', alignOffset: top - anchorRect.y }
    }

    return { ...options, side: 'bottom', sideOffset: top - anchorRect.bottom }
  }

  const { placement: landedPlacement, place } = usePopupPosition({
    anchor: () => {
      if (isPlacedByDimensions.value) {
        return null
      }

      const anchor = floatingReferenceEl.value

      return anchor instanceof Element || (anchor && 'x' in anchor) ? anchor as HTMLElement | { x: number, y: number } : null
    },
    el: () => floatingEl.value,
    options: getPositionOptions,
    once: () => !!menuProps.noMove,
  })

  /**
   * The placement the menu landed on (it flips when there isn't room), else the asked one. A menu over its
   * reference (`cover`, `matchHeight`) keeps the asked one: its side is only the way there
   */
  const menuPlacement = computed<PopupPlacement>(() => {
    const isOverReference = !isVirtual.value && (menuProps.cover || menuProps.matchHeight)

    return (isOverReference ? undefined : landedPlacement.value) ?? menuProps.placement ?? 'bottom'
  })

  function update() {
    if (isPlacedByDimensions.value) {
      syncVirtualDimensions()

      return
    }

    place()
  }

  // Template
  const transitionClass = computed(() => {
    if (menuProps.transitionClass) {
      return menuProps.transitionClass
    }

    switch (menuPlacement.value) {
      case 'top':
      case 'top-end':
      case 'top-start':
        return 'opacity-0 translate-y-6'

      case 'bottom':
      case 'bottom-end':
      case 'bottom-start':
        return 'opacity-0 -translate-y-6'

      case 'left':
      case 'left-end':
      case 'left-start':
        return 'opacity-0 translate-x-6'

      case 'right':
      case 'right-end':
      case 'right-start':
        return 'opacity-0 -translate-x-6'

      default:
        return 'opacity-0 scale-20'
    }
  })

  const transitionStyle = computed(() => {
    return {
      '--transitionDuration': `${menuProps.transitionDuration}ms`,
      '--zIndex': zIndex.value,
    }
  })

  const menuStyle = computed((): CSSProperties => {
    return {
      ...getSizeStyles(),
      ...dimensionsStyles.value,
      ...(menuProps.virtualDimensions && {
        width: `${menuProps.virtualDimensions.w}px`,
        height: `${menuProps.virtualDimensions.h}px`,
      }),
    }
  })

  /**
   * The size limits that follow the reference and the room around it (`position` sets the variables)
   */
  function getSizeStyles(): Record<string, string> {
    if (isPlacedByDimensions.value) {
      return {}
    }

    const styles: Record<string, string> = {}

    if (menuProps.fit) {
      styles.minWidth = 'var(--anchor-width)'
    }

    if (menuProps.matchWidth) {
      styles.width = 'var(--anchor-width)'
      styles.maxWidth = 'var(--anchor-width)'
    } else {
      styles.maxWidth = 'var(--available-width)'
    }

    if (menuProps.matchHeight) {
      styles.height = 'var(--anchor-height)'
      styles.maxHeight = 'var(--anchor-height)'

      return styles
    }

    // A `maxHeight` prop caps the room below or above the reference without overflowing the viewport
    const { maxHeight } = menuProps
    let cap: string | undefined

    if (typeof maxHeight === 'number') {
      cap = `${maxHeight}px`
    } else if (typeof maxHeight === 'string' && (maxHeight.endsWith('%') || maxHeight.endsWith('vh'))) {
      cap = `${Number.parseFloat(maxHeight)}dvh`
    }

    styles.maxHeight = cap
      ? `min(var(--available-height, 95dvh), ${cap})`
      : 'var(--available-height, 95dvh)'

    return styles
  }

  useEventListener(floatingEl, 'animationend', () => {
    floatingEl.value?.removeAttribute('data-bounce')
  })

  function bounce() {
    if (menuProps.noBounce) {
      return
    }

    floatingEl.value?.setAttribute('data-bounce', '')
  }

  // Lifecycle
  onMounted(() => {
    isMounted.value = true
    triggerSlotEl.value = getTriggerSlotEl?.()
    refreshAnchors()

    // A wrapper (MenuProxy) hands its trigger down from its own `onMounted`, which runs after this one
    if (import.meta.dev) {
      nextTick(() => {
        // (a `target` passed as a template ref that is still empty is fine: it may render later)
        if (menuProps.target === undefined && menuProps.referenceTarget === undefined && !triggerSlotEl.value && !menuProps.virtualConfig) {
          console.warn('[Menu] No trigger: render it through the `#trigger` slot or pass `target` / `referenceTarget`; the parent element is not the trigger anymore', getHost())
        }
      })
    }
  })

  onBeforeUnmount(() => {
    virtualSyncFrames.forEach(frame => cancelAnimationFrame(frame))
    virtualSyncFrames.clear()
    removeTriggerListener?.()

    menuResetUplift({ referenceEl: referenceEl.value })
  })

  return {
    // State
    debouncedModel,
    isChangeForced,
    modelHandler,
    calculateVirtualElement,
    hide,
    hideOnEscape,
    commitHide,

    // Placement
    menuPlacement,
    update,

    // Template
    transitionClass,
    transitionStyle,
    menuStyle,
    bounce,

    // Refresh
    refreshAnchors,
  }
}
