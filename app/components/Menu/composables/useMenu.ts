// @unocss-include

import { shift, useFloating } from '@floating-ui/vue'

// Types
import type { IMenuProps } from '../types/menu-props.type'

// Functions
import { menuResetUplift } from '../functions/menu-uplift'
import { useMenuMiddleware } from './useMenuMiddleware'
import { getElementSize } from '#layers/utilities/app/functions/get-element-size'

// Store
import { useMenuStore } from '../store/menu.store'

export function useMenu(payload: {
  menuProps: IMenuProps
  getHost: () => HTMLElement | null | undefined
  onHide: () => void
}) {
  const { menuProps, getHost, onHide } = payload
  let removeTriggerListener: (() => void) | undefined
  const floatingSyncFrames = new Set<number>()
  const isMounted = ref(false)

  // Utils
  const { getElement } = useFloatingUIUtils()

  const resolvedTrigger = computed(() => {
    const parentEl = getHost() ?? undefined

    return getElement({ elRef: menuProps.target ?? parentEl, parentEl })
  })

  const resolvedReference = computed(() => {
    const parentEl = getHost() ?? undefined

    return getElement({ elRef: menuProps.referenceTarget ?? parentEl, parentEl })
  })

  /**
   * Refreshes the `referenceEl` and `triggerEl`
   */
  function refreshAnchors() {
    if (!isMounted.value) {
      return
    }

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
      removeTriggerListener = () => target.removeEventListener(event, toggle)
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

  // Modle handling
  const modelHandler = computed({
    get: () => model.value,
    set: async val => {
      let shouldContinue = true

      if (!val && !isChangeForced.value) {
        shouldContinue = (await menuProps.beforeHideFnc?.()) ?? !menuProps.persistent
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

    // Through the guarded setter: closing from the trigger runs `beforeHideFnc` and respects `persistent`
    modelHandler.value = !model.value
  }

  function hide(force?: boolean) {
    isChangeForced.value = !!force
    modelHandler.value = false
  }

  /**
   * Escape forces the close only for a persistent menu; any other menu still runs `beforeHideFnc`.
   * `hide(force)` keeps its meaning for `$hide({ force })`.
   */
  function hideOnEscape(force?: boolean) {
    isFocusReturnPending = true
    hide(!!force && !!menuProps.persistent)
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
      trigger.focus({ preventScroll: true })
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

  function syncFloatingUIWithVirtualDimensions(payload?: {
    onDone?: () => void
  }) {
    const frame = requestAnimationFrame(() => {
      floatingSyncFrames.delete(frame)
      const element = floatingEl.value
      if (!element?.isConnected) {
        return
      }
      const isXDiff = virtualDimensions.value?.x !== floatingUI.x.value
      const isYDiff = virtualDimensions.value?.y !== floatingUI.y.value
      const { total } = getElementSize(
        element,
        { includeBorder: true, includePadding: true, includeMargin: true },
      )

      if (isXDiff || isYDiff || !virtualDimensions.value?.w || !virtualDimensions.value?.h) {
        virtualDimensions.value = {
          ...virtualDimensions.value!,
          x: floatingUI.x.value,
          y: floatingUI.y.value,
          w: total.width,
          h: total.height,
        }
      }

      payload?.onDone?.()
    })
    floatingSyncFrames.add(frame)
  }

  function calculateVirtualElement() {
    // Virtual based on virtual position
    const hasX = !isNil(virtualDimensions.value?.x)
    const hasY = !isNil(virtualDimensions.value?.y)

    if (isVirtual.value && virtualDimensions.value && hasX && hasY) {
      virtualEl.value = {
        getBoundingClientRect: () => ({
          width: 0,
          height: 0,
          x: virtualDimensions.value?.x ?? 0,
          y: virtualDimensions.value?.y ?? 0,
          left: virtualDimensions.value?.x ?? 0,
          top: virtualDimensions.value?.y ?? 0,
        }),
      }

      // Sync the virtual dimensions with the floating UI
      syncFloatingUIWithVirtualDimensions()

      return
    }

    // Virtual based on last pointer down event
    if (!lastPointerDownEvent.value) {
      return null
    }

    const { clientX, clientY } = lastPointerDownEvent.value

    virtualEl.value = {
      getBoundingClientRect: () => ({
        width: 0,
        height: 0,
        x: clientX,
        y: clientY,
        left: clientX,
        top: clientY,
      }),
    }

    // Sync the virtual dimensions with the floating UI
    if (virtualDimensions.value && (!hasX || !hasY)) {
      syncFloatingUIWithVirtualDimensions({
        onDone: calculateVirtualElement,
      })
    }
  }

  // Floating UI
  const { middleware } = useMenuMiddleware(menuProps, { arrowEl })
  const floatingUI = isVirtual.value && virtualDimensions.value
    ? useFloating(floatingReferenceEl, floatingEl, {
        placement: 'bottom-start',
        strategy: 'fixed',
        transform: false,
        middleware: [shift({ padding: 0, crossAxis: true })],
      })
    : useFloating(floatingReferenceEl, floatingEl, {
        middleware,
        placement: menuProps.placement,
        strategy: 'fixed',
        transform: false,
      })

  // floating-ui starts at `left: 0; top: 0`. Inside `<Transition appear>` the hydrated style is compared after the
  // browser re-serialized it (`0px`), so a menu open at the first render renders the unit itself
  const floatingStyles = computed(() => {
    const styles = floatingUI.floatingStyles.value

    return {
      ...styles,
      left: styles.left === '0' ? '0px' : styles.left,
      top: styles.top === '0' ? '0px' : styles.top,
    }
  })

  const arrowStyles = computed(() => {
    const { x, y } = floatingUI.middlewareData.value?.arrow ?? {}

    return { ...(x && { left: `${x}px` }), ...(y && { top: `${y}px` }) }
  })

  // Template
  const transitionClass = computed(() => {
    if (menuProps.transitionClass) {
      return menuProps.transitionClass
    }

    switch (floatingUI.placement.value) {
      case 'top':
      case 'top-end':
      case 'top-start':
        return 'opacity-0 transform-origin-top translate-y-6'

      case 'bottom':
      case 'bottom-end':
      case 'bottom-start':
        return 'opacity-0 transform-origin-bottom translate-y--6'

      case 'left':
      case 'left-end':
      case 'left-start':
        return 'opacity-0 transform-origin-left translate-x-6'

      case 'right':
      case 'right-end':
      case 'right-start':
        return 'opacity-0 transform-origin-right translate-x--6'

      default:
        return 'opacity-0 transform-origin-center scale-20'
    }
  })

  const transitionStyle = computed(() => {
    return {
      '--transitionDuration': `${menuProps.transitionDuration}ms`,
      '--zIndex': zIndex.value,
    }
  })

  const menuClass = computed(() => {
    return [
      {
        'is-cover': menuProps.cover,
        'is-fit': menuProps.fit,
        'is-match-width': menuProps.matchWidth,
        'is-match-height': menuProps.matchHeight,
        'has-transition': !menuProps.noTransition,
      },
    ]
  })

  const menuStyle = computed(() => {
    return {
      ...(menuProps.virtualDimensions && {
        width: `${menuProps.virtualDimensions.w}px`,
        height: `${menuProps.virtualDimensions.h}px`,
      }),
    }
  })

  useEventListener(floatingEl, 'animationend', () => {
    floatingEl.value?.classList.remove('bounce')
  })

  function bounce() {
    if (menuProps.noBounce) {
      return
    }

    floatingEl.value?.classList.add('bounce')
  }

  function handleClickOutside(ev: Event) {
    if (!model.value) {
      return
    }

    const targetEl = ev.target as HTMLElement

    const isTargetBody = targetEl === document.body
    const isPartOfFloatingUI = floatingEl.value?.contains(targetEl)
    const isPartOfReferenceEl = !isVirtual.value && (floatingReferenceEl.value as any)!.contains(targetEl)

    const lastFloatingElement = Array.from(document.querySelectorAll('.floating-element')).pop()
    const isNotifications = !!targetEl.closest('.notifications')

    if (
      !isTargetBody
      && !isPartOfFloatingUI
      && !isPartOfReferenceEl
      && !isNotifications
      && lastFloatingElement === floatingEl.value
    ) {
      if (menuProps.persistent) {
        bounce()

        return
      }

      hide()
    }
  }

  // Lifecycle
  onMounted(() => {
    isMounted.value = true
    refreshAnchors()
  })

  onBeforeUnmount(() => {
    floatingSyncFrames.forEach(frame => cancelAnimationFrame(frame))
    floatingSyncFrames.clear()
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

    // Floating UI
    floatingStyles,
    middlewareData: floatingUI.middlewareData,
    menuPlacement: floatingUI.placement,
    update: floatingUI.update,
    arrowStyles,

    // Template
    transitionClass,
    transitionStyle,
    menuClass,
    menuStyle,
    bounce,
    handleClickOutside,

    // Refresh
    refreshAnchors,
  }
}
