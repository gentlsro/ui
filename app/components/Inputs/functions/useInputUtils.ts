// Types
import type { IInputUtilsOptions } from '../types/input-utils-options.type'

// Functions
import { isInputFocusTarget, useInputWrapperUtils } from './useInputWrapperUtils'
import { useInputMask } from './useInputMask'

export function useInputUtils(options: IInputUtilsOptions) {
  const {
    props,
    emit,
    maskRef,
    eventHandlers = {},
    maskEventHandlers,
    menuElRef,
    preventFocusOnTouch,
  } = options

  // Utils
  const isInitialized = ref(false)
  const { getInputWrapperProps } = useInputWrapperUtils()

  const uiStore = useUIStore()
  const { onBlur, onFocus } = eventHandlers
  let disposed = false
  const timers = new Set<ReturnType<typeof setTimeout>>()
  onScopeDispose(() => {
    disposed = true
    timers.forEach(timer => clearTimeout(timer))
    timers.clear()
  })
  function defer(callback: () => void, delay = 0) {
    if (disposed || import.meta.server) {
      return
    }
    const timer = setTimeout(() => {
      timers.delete(timer)
      callback()
    }, delay)
    timers.add(timer)
  }
  const isTouched = ref(false)
  let isInternalFocus = false
  let skipNextInputClick = false

  // A cell always commits on blur (or Enter): its edits often rewrite a whole document
  const isEmitOnBlur = () => !!props.emitOnBlur || props.variant === 'cell'

  // `null` and `undefined` are both empty: an owner's `null` the mask reads back as the default
  // `emptyValue` (`undefined`) is no change to emit
  const isSameValue = (a: unknown, b: unknown) => isEqual(a, b) || (isNil(a) && isNil(b))

  const debouncedChange = useDebounceFn((val: any) => {
    if (disposed) {
      return
    }
    if (!isEmitOnBlur()) {
      if (!isSameValue(val, originalModel.value)) {
        originalModel.value = val
      }
    }
  }, () => props.debounce ?? 0)

  // Mask
  const lastValidValue = ref<any>()
  const { emptyValue } = toRefs(props)

  const originalModel = initRef({ props, propName: 'modelValue', defaultValue: props.emptyValue })
  // Keep the editable draft separate until debounce/blur commits it to the owner.
  const model = ref(originalModel.value)

  const { el, mask, masked, unmasked, typed, setTypedValue, clear: clearMask } = useInputMask(maskRef, {
    initialValue: model.value,
    getReformatValue: options.preserveValueOnMaskChange
      ? () => {
          if (isInitialized.value && mask.value?.masked.isComplete === false) {
            model.value = lastValidValue.value
          }

          return model.value
        }
      : undefined,
    isEmptyValue: value => isNil(value) || isEqual(value, props.emptyValue),
    onAccept: ev => {
      nextTick(() => {
        const val = maskEventHandlers?.onAccept?.(
          lastValidValue.value,
          ev,
          { typed, unmasked, masked },
        )

        if (!isNil(val)) {
          setTypedValue(val)
        }

        syncTypedWithModel()
      })
    },
    onComplete: ev => {
      nextTick(() => maskEventHandlers?.onCompleted?.(lastValidValue.value, ev))
    },
  })

  const isEmpty = computed(() => {
    return (
      typed.value === unref(emptyValue)
      || isNil(typed.value)
      || unmasked.value === ''
    )
  })

  // Wrapper
  const wrapperProps = getInputWrapperProps(props)

  // Layout
  const inputId = props.id ?? useId()
  const isBlurred = ref(true)

  const menuEl = computed(() => toValue(menuElRef))

  const label = computed(() => {
    if (typeof props.label === 'function') {
      return props.label()
    }

    return props.label
  })

  const inputElement = el

  const hasContent = computed(() => {
    return props.hasContent || !isEmpty.value || !!props.placeholder
  })

  const hasClearableBtn = computed(() => {
    return !props.readonly
      && !props.disabled
      && props.clearable
      && (props.hasContent || !isEmpty.value)
  })

  // Input methods
  const getInputElement = () => inputElement.value ?? undefined
  const select = () => inputElement.value?.select()

  const focus = (alignCursor?: boolean, preventScroll?: boolean) => {
    const activeBefore = document.activeElement

    inputElement.value?.focus({ preventScroll })

    if (isIosKeyboardFocusHolder(activeBefore)) {
      releaseIosKeyboardFocus()
    }

    if (alignCursor === true) {
      mask.value?.alignCursorFriendly()
    }
  }

  const blur = () => {
    isBlurred.value = true
    inputElement.value?.blur()
  }

  const clear = (shouldFocusAfterClear?: boolean) => {
    model.value = props.emptyValue
    originalModel.value = props.emptyValue

    const restoreFocus = shouldFocusAfterClear
      ?? (!isBlurred.value && !(preventFocusOnTouch && isTouchInteraction()))

    if (restoreFocus) {
      defer(focus)
    }

    defer(() => {
      emit('clear')
    })
  }

  function handleBlur(ev: FocusEvent) {
    const relatedTarget = ev.relatedTarget as HTMLElement
    const lastTarget = uiStore.lastPointerDownEl
    const isProgrammatic = uiStore.activeElement === document.body

    const isFocusable = isInputFocusTarget(lastTarget)

    const isSameWrapper = inputElement.value?.closest('.wrapper__body') === lastTarget?.closest('.wrapper__body')
    const relatedTargetWrapper = relatedTarget?.closest('.wrapper__body')
    const inputWrapper = inputElement.value?.closest('.wrapper__body')
    const isRelatedTargetFocusable = !relatedTarget
      || relatedTargetWrapper === inputWrapper

    // We prevent the blur event when clicking on focusable elements
    // in the same wrapper
    if (
      isFocusable
      && isSameWrapper
      && isRelatedTargetFocusable
      && !isProgrammatic
      && !(preventFocusOnTouch && isTouchInteraction())
    ) {
      ev.preventDefault()
      isInternalFocus = true
      focus()
      isInternalFocus = false

      return
    }

    // Reset the `model` to its `lastValidValue` if it differs
    const isSame = isEqual(model.value, lastValidValue.value)

    if (!isSame) {
      // We need to reset the iMask placeholder
      const isModelEmpty = isNil(originalModel.value)
        || toValue(originalModel) === toValue(emptyValue)

      if (isModelEmpty) {
        clearMask()
      } else {
        model.value = lastValidValue.value
      }
    }

    onBlur?.()
    blur()

    if (isEmitOnBlur()) {
      commit()
    }

    emit('blur', ev)
  }

  // Draft & commit (`emitOnBlur`): the typed value is a draft until blur or Enter writes it.
  // The parent's prop updates on its next render, so a second commit before then (Enter, then a blur) compares
  // against the value just written instead of the stale prop
  let pendingCommit: { value: unknown } | undefined

  const getCommittedValue = () => pendingCommit ? pendingCommit.value : originalModel.value

  function commit() {
    if (isSameValue(model.value, getCommittedValue())) {
      return
    }

    pendingCommit = { value: model.value }
    originalModel.value = model.value
    nextTick(() => {
      pendingCommit = undefined
    })
  }

  function handleKeydown(ev: KeyboardEvent) {
    if (
      ev.key === 'Tab'
      && !ev.shiftKey
      && !ev.ctrlKey
      && !ev.metaKey
      && !ev.altKey
      && !ev.isComposing
      && !props.readonly
      && !props.disabled
      && props.placeholderPrefill
      && isEmpty.value
    ) {
      ev.preventDefault()
      setTypedValue(props.placeholderPrefill)
      syncTypedWithModel()
      nextTick(() => {
        const input = inputElement.value
        if (input && 'setSelectionRange' in input) {
          const len = input.value.length
          input.setSelectionRange(len, len)
        }
      })

      return
    }

    // A read-only input has no draft: finalizing its mask would write its display-rounded value
    if (!isEmitOnBlur() || ev.isComposing || props.readonly || props.disabled) {
      return
    }

    // Enter is a new line in a textarea
    if (ev.key === 'Enter' && !(ev.target instanceof HTMLTextAreaElement)) {
      // Finalize the mask as a blur would (bounds, zeros), then commit its last valid value
      const live = toRaw(mask.value)

      live?.masked.doCommit()
      live?.updateControl()
      syncTypedWithModel()

      if (!isEqual(model.value, lastValidValue.value)) {
        model.value = lastValidValue.value
      }

      commit()
    } else if (ev.key === 'Escape' && !isEqual(model.value, getCommittedValue())) {
      // Escape discards the draft; only an unchanged input lets it through to close menus and dialogs
      ev.stopPropagation()
      model.value = getCommittedValue()
      lastValidValue.value = model.value
    }
  }

  // In some cases, we click into the wrapper but not directly in the control
  // element, so the `focus` does not get triggered. We need to handle this case manually
  function handleClickWrapper(ev: MouseEvent) {
    const target = ev.target as HTMLElement
    const isFocusable = isInputFocusTarget(target)
    const isTouchLabel = preventFocusOnTouch
      && isTouchPointer(ev)
      && target.closest('label')?.control === inputElement.value
    const isInputTarget = target === inputElement.value

    if (skipNextInputClick && isInputTarget) {
      skipNextInputClick = false

      return
    }

    skipNextInputClick = false

    // A label's default click action focuses its associated input separately
    // from mousedown. Handle this field's label without forwarding that focus.
    if (isTouchLabel) {
      ev.preventDefault()
    }

    if (menuEl.value?.isOpen) {
      menuEl.value?.hide()
    } else if (isFocusable || isTouchLabel) {
      handleFocusOrClick(ev)
    }
  }

  // Only `pointerdown` carries a reliable type: iOS Safari dispatches a tap's
  // `click` as a PointerEvent with `pointerType: 'mouse'`, so later events in
  // the same gesture read the type of the `pointerdown` that started it
  function isTouchPointer(ev?: Event) {
    if (ev instanceof PointerEvent) {
      if (ev.pointerType === 'touch' || ev.pointerType === 'pen') {
        return true
      }

      // A real mouse press must not reuse the preceding touch's history.
      // The store records this pointerdown after the input handler runs.
      if (ev.type !== 'click') {
        return false
      }
    }

    // WebKit can report pointerType="mouse" for a touch-generated click.
    // Use the preceding pointerdown, but never classify focus or keyboard
    // activation (detail=0) from that potentially stale pointer history.
    return ev instanceof MouseEvent && ev.detail > 0 && isTouchInteraction()
  }

  function isTouchInteraction() {
    const { lastPointerDownType, lastPointerDownEvent, lastKeydownEvent } = uiStore
    const isTouch = lastPointerDownType === 'touch' || lastPointerDownType === 'pen'
    const isKeyboardNewer = lastKeydownEvent
      && lastKeydownEvent.timeStamp > (lastPointerDownEvent?.timeStamp ?? 0)

    return isTouch && !isKeyboardNewer
  }

  // Both input event bindings need the same press bookkeeping: focus opens
  // the picker before the gesture's click reaches the wrapper. Suppress that
  // click's toggle, but keep later clicks on an already focused input working.
  // Touch pickers bind mousedown so cancelling editable focus preserves the
  // click in WebKit. They open on click, allowing scroll gestures to finish.
  function handleInputPress(ev: MouseEvent) {
    const isFocusPrevented = preventFocusOnTouch && isTouchPointer(ev)

    skipNextInputClick = !isFocusPrevented
      && !menuEl.value?.isOpen
      && ev.target === inputElement.value
      && document.activeElement !== inputElement.value

    if (isFocusPrevented) {
      ev.preventDefault()
    }
  }

  // Click & focus handling
  function handleFocusOrClick(ev?: Event) {
    if (uiStore.hasUserLeftPage || isInternalFocus) {
      return
    }

    const isSelectEvent = ev?.type === 'select'
    const isFocusEvent = ev instanceof FocusEvent
    // The focus coming back from the picker this input opened: the input is focused, the picker stays closed
    const isRestore = isFocusEvent && isFocusRestore()

    if (!props.disabled && !props.readonly && !isRestore) {
      const shouldHideFloating = !props.noHideFloating

      if (shouldHideFloating && (isFocusEvent || isSelectEvent)) {
        // Only the overlays opened above the one the input is in (a menu, or a
        // drawer that sits in a dialog)
        const input = inputElement.value
        const inputMenu = input && (getHideableLayerBelow(input) ?? input.closest('.floating-element'))

        $hide({ all: true, ignoreUntilEl: props.hideUntilEl ?? inputMenu })
      }

      nextTick(() => {
        menuEl.value?.show()
      })
    }

    // In some cases, for example `DateInput`, we don't want to focus the input
    // on mobile phones
    const isTouchEvent = isTouchPointer(ev)
    const isFocusPrevented = preventFocusOnTouch && isTouchEvent

    // When event is not a `FocusEvent`, we focus it and align the cursor
    const isInputFocused = uiStore.activeElement === inputElement.value

    // We need to manually focus the input when necessary, ie. when the event
    // would not focus the input automatically
    if (
      !isFocusEvent
      && !isSelectEvent
      && !isInputFocused
      && !isFocusPrevented
    ) {
      isInternalFocus = true
      focus(true)
      isInternalFocus = false
    }

    if (isFocusPrevented) {
      return
    }

    isBlurred.value = false
    isTouched.value ||= !props.disabled && !props.readonly

    emit('focus')
    onFocus?.(isTouchEvent ? 'touch' : 'mouse', ev)
  }

  // Autofocus on init (suppressed on phones to avoid popping the virtual keyboard uninvited)
  defer(() => {
    if (props.autofocus && shouldAutofocus(uiStore.lastPointerDownType)) {
      focus(undefined, true)
    }
  }, props.autofocusTimeout ?? 0)

  function syncTypedWithModel() {
    if (!isInitialized.value) {
      return
    }

    const value = isEmpty.value ? props.emptyValue : typed.value

    // We only emit the value when the mask is complete
    // or if we allow incomplete mask values
    // or if we removed the value (ie. isEmpty === true)
    const isComplete = mask.value?.masked.isComplete

    if (isComplete || props.allowIncompleteMaskValue || isEmpty.value) {
      lastValidValue.value = value
      debouncedChange(value)
    }

    model.value = value
  }

  // IMask handles equality, formatting, and empty numeric values.
  watch(model, setTypedValue)

  // We also need to sync the `model` when the `originalModel` changes. The
  // bound value is the last valid one too: a value with the same text never
  // reaches the mask's accept, so a blur would restore the previous value
  watch(originalModel, val => {
    model.value = val
    lastValidValue.value = val
  })

  // Initialize
  onMounted(() => {
    nextTick(() => {
      isInitialized.value = true
      lastValidValue.value = model.value
    })
  })

  provide('inputId', inputId)

  return {
    // Mask
    elMask: mask,

    // Layout
    el,
    label,
    inputId,
    isBlurred,
    hasContent,
    wrapperProps,
    isTouched,
    hasClearableBtn,

    // State
    originalModel,
    model,
    masked,
    typed,
    unmasked,
    hasNoValue: isEmpty,
    lastValidValue,
    setTypedValue,

    handleBlur,
    handleKeydown,
    isEmitOnBlur,
    commit,
    clear,
    focus,
    select,
    blur,
    getInputElement,
    handleFocusOrClick,
    handleMouseDown: handleInputPress,
    handlePointerDown: handleInputPress,
    handleClickWrapper,
  }
}
