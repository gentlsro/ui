// @vapor-ready
// Types
import type { ISelectorProps } from '../types/selector-props.type'
import type { ISelectorEmits } from '../types/selector-emits.type'
import type { IFieldProps } from '../../Field/types/field-props.type'

// Functions
import { getListItemKey } from '../../List/functions/helpers'
import { useSelectorStore } from '../stores/selector.store'

export type OnBeforeFocus = NonNullable<NonNullable<IFieldProps['eventHandlers']>['onBeforeFocus']>

export function useSelector(payload: {
  getElement: () => HTMLElement | undefined
  props: ISelectorProps
  emits: ISelectorEmits
}) {
  const { getElement, props, emits } = payload

  // Store
  const { model, search, isPickerActive } = useSelectorStore()

  // Layout
  const optionKey = toRef(props, 'optionKey', 'id')

  const hasContent = computed(() => {
    if (!isNil(props.hasContent)) {
      return props.hasContent
    }

    return Array.isArray(model.value)
      ? model.value.length > 0
      : !isNil(getListItemKey(model.value, optionKey.value)) && model.value !== ''
  })

  // Picker
  const isPreventNextFocus = ref(false)

  function handleBeforeHide(payload?: { restoreFocus?: boolean }) {
    if (payload?.restoreFocus !== false) {
      const element = getElement()
      isPreventNextFocus.value = !!element && document.activeElement !== element
      element?.focus()
      isPreventNextFocus.value = false
    }

    emits('picker-before-hide')
  }

  function handleBeforeShow() {
    emits('picker-before-show')
  }

  function handleHide() {
    isPickerActive.value = false

    if (props.clearSearchOnHide) {
      search.value = ''
    }

    emits('picker-hide')
  }

  function handleShow() {
    emits('picker-show')
  }

  return {
    hasContent,
    isPreventNextFocus,
    handleBeforeHide,
    handleBeforeShow,
    handleHide,
    handleShow,
  }
}
