// Types
import type { IFieldProps } from '../types/field-props.type'

// Functions
import { useFieldFocus } from './useFieldFocus'

export function useFieldUtils(options?: {
  props?: IFieldProps
  emit?: (event: 'focus' | 'blur', ev?: FocusEvent) => void
  getElement?: () => HTMLElement | undefined
  menuElRef?: MaybeRefOrGetter
  onFocus?: (ev?: PointerEvent | FocusEvent) => void
  onBeforeFocus?: (ev?: PointerEvent | FocusEvent) => { shouldFocus?: boolean, shouldHideFloating?: boolean } | undefined
}) {
  const { props, menuElRef, onFocus, onBeforeFocus, emit, getElement } = options || {}

  // Layout
  const el = ref<HTMLDivElement>()
  const inputId = props?.id ?? useId()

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

  const {
    isBlurred,
    isTouched,
    focusAndOpen,
    handleMouseDown,
    handleFocus,
    handleClick,
  } = useFieldFocus({
    props,
    menuElRef,
    getElement: () => controlElement.value,
    focusElement: () => controlElement.value?.focus(),
    open: ev => onFocus?.(ev as PointerEvent | FocusEvent),
    onBeforeOpen: retainIosKeyboardFocus,
    onBeforeFocus: ev => onBeforeFocus?.(ev as PointerEvent | FocusEvent),
    onFocus: () => emit?.('focus'),
  })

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
    focusAndOpen,
    handleMouseDown,
    handleFocus,
    handleClick,
    handleBlur,
  }
}
