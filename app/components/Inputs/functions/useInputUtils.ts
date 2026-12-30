// Types
import type { IInputUtilsOptions } from '../types/input-utils-options.type'

// Functions
import { useInputWrapperUtils } from './useInputWrapperUtils'
import { useInputMask } from './useInputMask'

export function useInputUtils(options: IInputUtilsOptions) {
  const {
    props,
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
  const instance = getCurrentInstance()
  const { onBlur, onFocus } = eventHandlers
  const isTouched = ref(false)
  let isInternalFocus = false
  let skipNextInputClick = false

  // A cell always commits on blur (or Enter): its edits often rewrite a whole document
  const isEmitOnBlur = () => !!props.emitOnBlur || props.variant === 'cell'

  const debouncedChange = useDebounceFn((val: any) => {
    if (!isEmitOnBlur()) {
      const isSame = isEqual(val, originalModel.value)

      if (!isSame) {
        originalModel.value = val
      }
    }
  }, props.debounce ?? 0)

  // Mask
  const lastValidValue = ref<any>()
  const { emptyValue } = toRefs(props)

  const originalModel = useVModel(props, 'modelValue', undefined, { defaultValue: props.emptyValue })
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

  const inputElement = computed(() => {
    return unrefElement(el.value as any) as HTMLInputElement | undefined
  })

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
  const getInputElement = () => inputElement.value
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

    if (shouldFocusAfterClear || !isBlurred.value) {
      setTimeout(focus, 0)
    }

    setTimeout(() => {
      instance?.emit('clear')
    }, 0)
  }

  function handleBlur(ev: FocusEvent) {
    const relatedTarget = ev.relatedTarget as HTMLElement
    const lastTarget = uiStore.lastPointerDownEl
    const isProgrammatic = uiStore.activeElement === document.body

    const isFocusable = lastTarget?.classList.contains('input-wrapper__focusable')
      || !!lastTarget?.closest('.input-wrapper__focusable')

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

    instance?.emit('blur', ev)
  }

  // Draft & commit (`emitOnBlur`): the typed value is a draft until blur or Enter writes it.
  // The parent's prop updates on its next render, so a second commit before then (Enter, then a blur) compares
  // against the value just written instead of the stale prop
  let pendingCommit: { value: unknown } | undefined

  const getCommittedValue = () => pendingCommit ? pendingCommit.value : originalModel.value

  function commit() {
    if (isEqual(model.value, getCommittedValue())) {
      return
    }

    pendingCommit = { value: model.value }
    originalModel.value = model.value
    nextTick(() => {
      pendingCommit = undefined
    })
  }

  function handleKeydown(ev: KeyboardEvent) {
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

  // In some cases, we click into the wrapper but not directly in the `.control`
  // element, so the `focus` does not get triggered. We need to handle this case manually
  function handleClickWrapper(ev: MouseEvent) {
    const target = ev.target as HTMLElement
    const isFocusable = target.classList.contains('input-wrapper__focusable')
      || !!target.closest('.input-wrapper__focusable')

    const isInputTarget = target === inputElement.value

    if (skipNextInputClick && isInputTarget) {
      skipNextInputClick = false

      return
    }

    skipNextInputClick = false

    if (menuEl.value?.isOpen) {
      menuEl.value?.hide()
    } else if (isFocusable) {
      handleFocusOrClick(ev)
    }
  }

  // Only `pointerdown` carries a reliable type: iOS Safari dispatches a tap's
  // `click` as a PointerEvent with `pointerType: 'mouse'`, so later events in
  // the same gesture read the type of the `pointerdown` that started it
  function isTouchPointer(ev?: Event) {
    const pointerType = ev instanceof PointerEvent && ev.type === 'pointerdown'
      ? ev.pointerType
      : uiStore.lastPointerDownType

    return pointerType === 'touch' || pointerType === 'pen'
  }

  // Block focus (and the keyboard) on touch. Do not open the picker here:
  // the same tap's leftover click would land on the overlay. The wrapper
  // click handler opens it after that click hits the still-closed input.
  function handlePointerDown(ev: PointerEvent) {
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
    if (uiStore.hasUserLeftPage || uiStore.isFocusingQuietly || isInternalFocus) {
      return
    }

    const isSelectEvent = ev?.type === 'select'
    const isFocusEvent = ev instanceof FocusEvent

    if (!props.disabled && !props.readonly) {
      const shouldHideFloating = !props.noHideFloating

      if (shouldHideFloating && (isFocusEvent || isSelectEvent)) {
        const inputMenu = inputElement.value?.closest('.floating-element')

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
      if (isFocusEvent) {
        blur()
      }

      return
    }

    isBlurred.value = false
    isTouched.value = !props.disabled && !props.readonly

    instance?.emit('focus')
    onFocus?.(isTouchEvent ? 'touch' : 'mouse', ev)
  }

  // Autofocus on init
  setTimeout(() => {
    if (props.autofocus && import.meta.client) {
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

  // We also need to sync the `model` when the `originalModel` changes
  watch(originalModel, val => {
    model.value = val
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
    clear,
    focus,
    select,
    blur,
    getInputElement,
    handleFocusOrClick,
    handlePointerDown,
    handleClickWrapper,
  }
}
