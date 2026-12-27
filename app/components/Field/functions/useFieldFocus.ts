// @vapor-ready: refs and DOM element getters only, no implicit component instance

import { isInputFocusTarget } from '../../Inputs/functions/useInputWrapperUtils'

// Types
import type { IFieldProps } from '../types/field-props.type'

type IFieldPicker = {
  isOpen?: boolean
  hide: () => void
}

/**
 * Focus and clicks of a field, the same for text inputs and those built on Field.
 *
 * - Any focus opens the picker (a press, Tab, `focus()`), except the one coming back from an overlay
 * - A click toggles the picker, except the click of the press whose focus has just opened it
 *
 * Bind `handleMouseDown` and `handleClick` to the wrapper, `handleFocus` to the control
 */
export function useFieldFocus(options: {
  props?: Pick<IFieldProps, 'disabled' | 'readonly' | 'noHideFloating' | 'hideUntilEl'>
  getElement: () => HTMLElement | null | undefined
  focusElement: () => void
  menuElRef?: MaybeRefOrGetter

  /** Taps open the picker without focusing the input, so the virtual keyboard stays closed */
  preventFocusOnTouch?: boolean
  open?: (ev?: Event) => void

  /** Runs in the gesture itself, `open` a tick later */
  onBeforeOpen?: () => void
  onBeforeFocus?: (ev?: Event) => { shouldFocus?: boolean, shouldHideFloating?: boolean } | undefined
  onFocus?: (ev: FocusEvent) => void
}) {
  const { props, getElement, focusElement, menuElRef, preventFocusOnTouch, open, onBeforeOpen, onBeforeFocus, onFocus } = options

  const uiStore = useUIStore()

  const isBlurred = ref(true)
  const isTouched = ref(false)
  let isOpenedByFocus = false

  const getPicker = () => toValue(menuElRef) as IFieldPicker | null | undefined
  const isEditable = () => !props?.readonly && !props?.disabled

  // Whether the last gesture is a tap that must not focus the input. iOS Safari dispatches a tap's `click` with
  // `pointerType: 'mouse'`, so the type comes from the `pointerdown` that started it, unless a key was pressed since
  function isTapping() {
    const { lastPointerDownType, lastPointerDownEvent, lastKeydownEvent } = uiStore

    return !!preventFocusOnTouch
      && (lastPointerDownType === 'touch' || lastPointerDownType === 'pen')
      && (lastKeydownEvent?.timeStamp ?? 0) <= (lastPointerDownEvent?.timeStamp ?? 0)
  }

  // (a click without a press, as from a script or a screen reader, has no `detail`)
  const isFocuslessTap = (ev: MouseEvent) => ev.detail > 0 && isTapping()

  function openPicker(ev?: Event) {
    if (isEditable()) {
      onBeforeOpen?.()
      nextTick(() => open?.(ev))
    }
  }

  function handleMouseDown(ev: MouseEvent) {
    const target = ev.target as Element
    const isControl = !!getElement()?.contains(target)

    isOpenedByFocus = false

    // The padding and the label focus nothing: a press on it would only take the focus from the input (or from the open menu's
    // search, which closes the menu). The control takes it itself, unless it must not
    if (isFocuslessTap(ev) ? isControl : !isControl && !props?.disabled && isInputFocusTarget(target)) {
      ev.preventDefault()
    }
  }

  function handleFocus(ev: FocusEvent) {
    if (uiStore.hasUserLeftPage) {
      return
    }

    if (!isFocusRestore() && !getPicker()?.isOpen) {
      const { shouldFocus = true, shouldHideFloating = !props?.noHideFloating } = onBeforeFocus?.(ev) ?? {}

      if (isEditable() && shouldHideFloating) {
        // Only the overlays opened above the one the input is in (a menu, or a drawer that sits in a dialog)
        const el = getElement()
        const ownLayer = el && (getHideableLayerBelow(el) ?? el.closest('.floating-element'))

        $hide({ all: true, ignoreUntilEl: props?.hideUntilEl ?? ownLayer })
      }

      if (shouldFocus) {
        isOpenedByFocus = true
        openPicker(ev)
      }
    }

    isBlurred.value = false
    isTouched.value ||= isEditable()
    onFocus?.(ev)
  }

  /** Focuses the control and opens the picker, unless the focus has opened it */
  function focusAndOpen(ev?: Event) {
    isOpenedByFocus = false

    if (document.activeElement !== getElement()) {
      focusElement()
    }

    if (!isOpenedByFocus && onBeforeFocus?.(ev)?.shouldFocus !== false) {
      openPicker(ev)
    }

    isOpenedByFocus = false
  }

  function handleClick(ev: MouseEvent) {
    const isOpening = isOpenedByFocus
    isOpenedByFocus = false

    if (isOpening) {
      return
    }

    const target = ev.target as Element
    const picker = getPicker()
    const isFieldPart = isInputFocusTarget(target)

    // The label would send the input a focus and a click of its own
    if (isFieldPart && target.closest('label')) {
      ev.preventDefault()
    }

    if (picker?.isOpen) {
      picker.hide()
    } else if (isFieldPart && isFocuslessTap(ev)) {
      openPicker(ev)
    } else if (isFieldPart) {
      focusAndOpen(ev)
    }
  }

  return {
    isBlurred,
    isTouched,
    isTapping,
    focusAndOpen,
    handleMouseDown,
    handleFocus,
    handleClick,
  }
}
