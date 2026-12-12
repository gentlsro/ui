import { isInputFocusTarget } from '../../Inputs/functions/useInputWrapperUtils'

// Types
import type { IFieldProps } from '../types/field-props.type'

export function useFieldUtils(options?: {
  props?: IFieldProps
  emit?: (event: 'focus' | 'blur', ev?: FocusEvent) => void
  getElement?: () => HTMLElement | undefined
  menuElRef?: MaybeRefOrGetter
  onFocus?: (ev?: PointerEvent | FocusEvent) => void
  onBeforeFocus?: (ev?: PointerEvent | FocusEvent) => { shouldFocus?: boolean, shouldHideFloating?: boolean }
}) {
  const { props, menuElRef, onFocus, onBeforeFocus, emit, getElement } = options || {}

  // Store
  const uiStore = useUIStore()

  // Utils

  // Layout
  const el = ref<HTMLDivElement>()
  const inputId = props?.id ?? useId()
  const isBlurred = ref(true)
  const isTouched = ref(false)
  const menuEl = computed(() => toValue(menuElRef))
  let pointerDownTarget: EventTarget | null
  let skipNextControlClick = false
  let isInternalFocus = false

  const inputElement = computed(() => {
    if (getElement) {
      return getElement()
    }

    // A Vapor component bound to `el` (e.g. Field) has no `$el`, only its exposed elements
    const exposed = el.value as { controlElement?: HTMLElement, element?: HTMLElement } | undefined

    return exposed?.controlElement ?? exposed?.element ?? unrefElement(el) as HTMLElement | undefined
  })

  const controlElement = computed(() => {
    return inputElement.value?.closest('[data-slot="control"]') as HTMLElement | undefined
      ?? inputElement.value
  })

  const label = computed(() => {
    if (typeof props?.label === 'function') {
      return props?.label()
    }

    return props?.label
  })

  const isEditable = computed(() => {
    return !props?.readonly && !props?.disabled
  })

  const hasClearableBtn = computed(() => {
    return (
      !props?.readonly && !props?.disabled && props?.clearable
    )
  })

  // In some cases, we click into the wrapper but not directly in the control
  // element, so the `focus` does not get triggered. We need to handle this case manually
  function handlePointerDown(ev: PointerEvent) {
    const target = ev.target as HTMLElement

    pointerDownTarget = target
    skipNextControlClick = !menuEl.value?.isOpen
      && !!controlElement.value?.contains(target)
      && document.activeElement !== controlElement.value
  }

  function handleClickWrapper(ev: MouseEvent) {
    const target = ev.target as HTMLElement
    const isFocusable = isInputFocusTarget(target)
    // Focus can change control geometry before pointer-up. Firefox then sends
    // the click to a shared ancestor; it still belongs to the opening gesture.
    const isInitialControlClick = skipNextControlClick
      && pointerDownTarget instanceof Node
      && target.contains(pointerDownTarget)

    pointerDownTarget = null
    skipNextControlClick = false

    if (isInitialControlClick) {
      return
    }

    if (menuEl.value?.isOpen) {
      menuEl.value.hide()
    } else if (isFocusable) {
      handleFocusOrClick(ev)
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
    const {
      shouldFocus = true,
      shouldHideFloating = !props?.noHideFloating,
    } = onBeforeFocus?.(ev as PointerEvent | FocusEvent) ?? {}

    if (isEditable.value && !isRestore) {
      if (shouldHideFloating && (isFocusEvent || isSelectEvent)) {
        const inputMenu = inputElement.value?.closest('.floating-element')

        $hide({
          all: true,
          ignoreUntilEl: props?.hideUntilEl ?? inputMenu,
        })
      }

      if (!shouldFocus) {
        return
      }

      nextTick(() => {
        onFocus?.(ev as PointerEvent | FocusEvent)
      })
    }

    isInternalFocus = true
    inputElement.value?.focus?.()
    isInternalFocus = false
    retainIosKeyboardFocus()

    isTouched.value ||= isEditable.value
    isBlurred.value = false
    emit?.('focus')
  }

  function handleBlur(ev: FocusEvent) {
    isBlurred.value = true
    emit?.('blur', ev)
  }

  function getFieldProps(props: IFieldProps) {
    return reactivePick(props, [
      'cursor',
      'disabled',
      'errors',
      'errorTakesSpace',
      'errorVisible',
      'focusInputOnLabelClick',
      'hasContent',
      'hint',
      'label',
      'labelHint',
      'labelInlineWidth',
      'layout',
      'loading',
      'marker',
      'name',
      'noBorder',
      'noContent',
      'originalValue',
      'placeholder',
      'preferMargin',
      'readonly',
      'required',
      'size',
      'stackLabel',
      'validation',
      'validationPath',
      'variant',
      'ui',
    ])
  }

  provide('inputId', inputId)

  return {
    el,
    inputId,
    isEditable,
    hasClearableBtn,
    label,
    isTouched,
    isBlurred,
    getFieldProps,
    handleClickWrapper,
    handlePointerDown,
    handleFocusOrClick,
    handleBlur,
  }
}
