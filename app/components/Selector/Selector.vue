<script setup lang="ts">
// Types
import type { ISelectorProps } from './types/selector-props.type'
import type { ISelectorEmits } from './types/selector-emits.type'

import { isTypeaheadKey } from '@ui-sdk/core'

// Functions
import { useSelector } from './composables/useSelector'
import { useFieldUtils } from '../Field/functions/useFieldUtils'
import { isInputFocusTarget } from '../Inputs/functions/useInputWrapperUtils'
import { useInputValidationUtils } from '../Inputs/functions/useInputValidationUtils'

// Store
import { SELECTOR_ID_KEY, useSelectorStore } from './stores/selector.store'
import { selectorTransformOptions } from './functions/selector-transform-options'
import { getSelectorValueKeys } from './functions/selector-option-cache'
import { getListItemEmitValue, getListItemKey } from '../List/functions/helpers'

// Theme
import { selectorTheme } from './selector.theme'
import { inputAddonClass } from '../InputWrapper/input-wrapper.theme'

const props = withDefaults(defineProps<ISelectorProps>(), {
  ...getComponentProps('selector'),

  maxChipsRows: props => {
    switch (props.layout) {
      case 'inline':
        return 10

      case 'label-inside':
      case 'regular':
      default:
        return 2
    }
  },
})

const emits = defineEmits<ISelectorEmits>()

const fieldEl = useTemplateRef('fieldEl')

defineExpose({
  isTouched: () => isTouched.value,
  getInputElement: () => fieldEl.value?.controlElement,
  focus: () => handleFocusOrClick(),
  select: () => handleFocusOrClick(),
  blur: () => isPickerActive.value = false,
  clear: () => {
    model.value = props.emptyValue
    search.value = ''
  },
})

// Init
const uuid = generateUUID()
provideLocal(SELECTOR_ID_KEY, uuid)

// Validations
const { path } = useInputValidationUtils(props)

// Utils
const { fn } = useFn({
  source: { type: 'component', name: 'Selector' },
})

const onFocus = props.eventHandlers?.onFocus
const onBeforeFocus = props.eventHandlers?.onBeforeFocus

// Store
const {
  model,
  search,
  isPickerActive,
  options,
  optionsOriginal,
} = useSelectorStore({ props })

const mergedProps = computed(() => getComponentMergedProps('selector', props))

// Menu ~ its code loads on the first opening and it stays mounted after. Until then the opening is pending
const slots = useSlots()
const selectorMenuEl = useTemplateRef('selectorMenuEl')
const isMenuPending = computed(() => isPickerActive.value && !selectorMenuEl.value && !slots.menu)
const isMenuOpen = computed(() => isPickerActive.value && !isMenuPending.value)

function dismissPendingMenu() {
  if (isMenuPending.value) {
    isPickerActive.value = false

    if (props.clearSearchOnHide) {
      search.value = ''
    }
  }
}

useLayer({
  el: () => isMenuPending.value ? fieldEl.value?.element : null,
  onDismiss: dismissPendingMenu,
  hideable: { type: 'menu', hide: dismissPendingMenu, isPending: true },
})

// The selected options' keys: a native form gets one hidden input per key under `name`, as from a `<select>`
const selectedKeys = computed(() => getSelectorValueKeys({
  value: model.value,
  optionKey: props.optionKey ?? 'id',
  emptyValue: props.emptyValue,
}))

// Field
const {
  inputId,
  label: labelText,
  isEditable,
  isTouched,
  getFieldProps,
  handleBlur,
  handleFocusOrClick,
  handleClickWrapper,
  handlePointerDown,
} = useFieldUtils({
  props,
  emit: event => event === 'focus' ? emits('focus') : emits('blur'),
  getElement: () => fieldEl.value?.controlElement,
  menuElRef: reactive({ isOpen: isPickerActive, hide: () => isPickerActive.value = false }),
  onBeforeFocus: ev => {
    if (isPreventNextFocus.value && ev instanceof FocusEvent) {
      isPreventNextFocus.value = false

      return { shouldFocus: false, shouldHideFloating: false }
    }
    isPreventNextFocus.value = false

    // A click can finish after focus has already opened the menu and its search.
    if (isPickerActive.value) {
      return { shouldFocus: false, shouldHideFloating: false }
    }

    return onBeforeFocus?.(ev, isPickerActive) ?? {}
  },
  onFocus: ev => onFocus ? onFocus(ev, isPickerActive) : isPickerActive.value = true,
})

const fieldProps = getFieldProps(props)

// Layout
const {
  isPreventNextFocus,
  hasContent,
  handleBeforeHide,
  handleBeforeShow,
  handleHide,
  handleShow,
} = useSelector({ props, emits, getElement: () => fieldEl.value?.controlElement })

const referenceEl = ref<HTMLDivElement>()
const size = toRef(props, 'size')
const readonly = toRef(props, 'readonly')

// The listbox in the menu (the List's id + `-listbox`), which the control, a combobox, opens
const listId = `${inputId}-list`

const controlLabel = computed(() => {
  const label = props.controlAttrs?.['aria-label'] ?? labelText.value

  return typeof label === 'string' ? label : undefined
})

const controlAttrs = computed(() => {
  return {
    'role': 'combobox',
    'aria-haspopup': 'listbox',
    'aria-expanded': String(isPickerActive.value),
    'aria-controls': isMenuOpen.value ? `${listId}-listbox` : undefined,
    'aria-label': controlLabel.value,
    'aria-disabled': props.disabled || undefined,
    'aria-readonly': props.readonly || undefined,
    ...props.controlAttrs,
  }
})

function handleSelectorClick(ev: MouseEvent) {
  // The menu's popup sits in the field's DOM (in the top layer): a click in it is the menu's own. A popup the field
  // itself sits in (a dialog) contains the listener's element instead
  const popup = ev.target instanceof Element ? ev.target.closest('[popover]') : null

  if (popup && !(ev.currentTarget instanceof Node && popup.contains(ev.currentTarget))) {
    return
  }

  // With the menu open, a click on the control closes it like a click anywhere else in the field;
  // `handleClickWrapper` still skips the click that finishes the opening gesture
  const isControlClick = ev.target instanceof Element && !!ev.target.closest('[data-slot="control"]')

  if (isControlClick && !isPickerActive.value) {
    handleFocusOrClick(ev)

    return
  }

  handleClickWrapper(ev)
}

// A press on the field's padding focuses nothing, so the open menu's search would blur and close the menu, and the
// click that follows would open it again. Keep the focus in the menu: the click closes it
function handleMouseDown(ev: MouseEvent) {
  if (isPickerActive.value && isInputFocusTarget(ev.target as Element)) {
    ev.preventDefault()
  }
}

// Moving on to another element (Tab) gives up a menu that still loads
function handleControlBlur(ev: FocusEvent) {
  if (ev.relatedTarget) {
    dismissPendingMenu()
  }

  handleBlur(ev)
}

function handleClear() {
  model.value = props.emptyValue
  emits('clear')
}

/**
 * The closed control opens on Space and the arrow keys, as a select-only combobox does; a typed character opens it
 * too, searching for that character (or, without the search, leaving the next ones to the listbox's typeahead)
 */
function handleKeydown(ev: KeyboardEvent) {
  if (!isEditable.value || isMenuOpen.value || ev.target !== fieldEl.value?.controlElement) {
    return
  }

  // (a space in the text typed while the menu loads is part of it)
  const isTypedSpace = ev.key === ' ' && isMenuPending.value && !!search.value
  const isOpenKey = (ev.key === ' ' && !isTypedSpace) || ev.key === 'ArrowDown' || ev.key === 'ArrowUp'
  const isTyped = !isOpenKey && isTypeaheadKey(ev)

  if (!isOpenKey && !isTyped) {
    return
  }

  ev.preventDefault()
  ev.stopPropagation()

  // (typing goes on while the menu loads: it opens with the whole text)
  if (isTyped && !props.noSearch) {
    search.value = isMenuPending.value ? `${search.value ?? ''}${ev.key}` : ev.key
  }

  if (isMenuPending.value) {
    return
  }

  isPreventNextFocus.value = false
  handleFocusOrClick(ev)
}

// Options: the parent's options become the internal ones, also when the parent changes its array in place (`push`),
// and the internal ones (loaded by `immediateFetch`) go back to the parent. Each side ignores the write it causes
const { ignoreUpdates: ignoreOptionsUpdates } = watchIgnorable(
  options,
  items => ignoreOptionsOriginalUpdates(() => {
    optionsOriginal.value = items
  }),
  { flush: 'sync' },
)

const { ignoreUpdates: ignoreOptionsOriginalUpdates } = watchIgnorable(
  optionsOriginal,
  items => ignoreOptionsUpdates(() => {
    options.value = selectorTransformOptions(items, props)
  }),
  { immediate: true, deep: 1, flush: 'sync' },
)

const hasClearButton = computed(() => {
  return isEditable.value && props.clearable && hasContent.value
})

// Picker
const placement = ref(mergedProps.value?.menuProps?.placement ?? 'bottom')

// The field's own parts toggle the menu themselves, so a press on them is not outside it
const ignoredEls = computed(() => [
  `#${inputId}-wrapper :is([data-slot="prepend"], [data-slot="field"], [data-slot="loading"], [data-slot="append"])`,
])

const menuProps = computed(() => {
  const configuredMenuProps = mergedProps.value.menuProps ?? {}
  const _menuProps = {
    ...configuredMenuProps,
    ignoreClickOutside: [
      ...configuredMenuProps.ignoreClickOutside ?? [],
      ...ignoredEls.value,
    ],
  }
  const matchWidth = !props.noMenuMatchWidth

  if (!isNil(props.noMenuMatchWidth)) {
    return {
      ..._menuProps,
      ...(
        matchWidth
          ? { offset: 0, noArrow: true, matchWidth }
          : { offset: 8, noArrow: false, matchWidth: false }
      ),
    }
  }

  return _menuProps
})

// Preselect first: once, when the first options come while the value is empty (at setup, after `immediateFetch` or
// when the parent passes them later). A value set first, or options loaded for the open menu (the user is choosing),
// end it, so clearing the value never picks again
let isPreselectSettled = !props.preselectFirst

watch(
  [options, model],
  () => {
    if (isPreselectSettled) {
      return
    }

    if (selectedKeys.value.length) {
      isPreselectSettled = true

      return
    }

    const firstOption = options.value[0]

    if (!firstOption) {
      return
    }

    isPreselectSettled = true

    if (isPickerActive.value) {
      return
    }

    const value = getListItemEmitValue(firstOption, {
      emitKey: props.emitKey,
      itemKey: props.optionKey,
      itemByKey: { [getListItemKey(firstOption, props.optionKey)]: firstOption },
    })

    model.value = props.multi ? [value] : value
  },
  { immediate: true },
)

// Styles: the shell's parts, with the frame of an open menu merged into its border
const outlined = computed(() => !props.noBorder && (props.variant ?? 'outlined') === 'outlined')
const theme = computed(() => {
  const isJoined = isMenuOpen.value && !props.noMenuMatchWidth

  return selectorTheme({
    size: props.size,
    open: isMenuOpen.value && outlined.value,
    wrap: !props.useScroller,
    joined: isJoined ? (placement.value.startsWith('top') ? 'top' : 'bottom') : undefined,
  })
})

const fieldUi = computed(() => {
  const { inner: _inner, dropdownIcon: _dropdownIcon, ...own } = mergedProps.value.ui ?? {}

  return {
    ...own,
    border: theme.value.border({ class: own.border }),
  }
})

const addonClass = computed(() => inputAddonClass(mergedProps.value.ui))

// The menu anchors to the field's frame; read it after the Field mounts or changes layout
watch(
  [fieldEl, () => props.layout],
  () => {
    referenceEl.value = fieldEl.value?.element
      ?.querySelector<HTMLDivElement>('[data-slot="border"]') ?? undefined
  },
  { flush: 'post' },
)

// Initialize the options if `immediate` is set
if (props.immediateFetch && mergedProps.value.loadData?.fnc) {
  const mergedListPropsLoadData = getComponentMergedProps('list', mergedProps.value.listProps ?? {})

  import('../List/functions/list-fetch-data').then(({ listFetchData }) => listFetchData({
    search: search.value ?? '',
    fn,
    loadData: merge(mergedListPropsLoadData.loadData, mergedProps.value.loadData),
    items: [],
    modifiers: mergedProps.value.listProps?.modifiers,
  })).then(res => {
    if (!res) {
      return
    }

    options.value = res.items
  })
}
</script>

<template>
  <Field
    v-bind="fieldProps"
    :id="inputId"
    ref="fieldEl"
    :ui="fieldUi"
    :has-content
    :control-attrs
    :data-state="isPickerActive ? 'open' : 'closed'"
    data-onboarding="selector"
    @focus="handleFocusOrClick"
    @keydown="handleKeydown"
    @pointerdown="handlePointerDown"
    @mousedown="handleMouseDown"
    @blur="handleControlBlur"
    @click="handleSelectorClick"
  >
    <!-- Label -->
    <template
      v-if="$slots.label"
      #label="labelProps"
    >
      <slot
        name="label"
        v-bind="labelProps"
      />
    </template>

    <template
      v-if="$slots.hint"
      #hint
    >
      <slot name="hint" />
    </template>

    <!-- Prepend -->
    <template
      v-if="$slots.prepend"
      #prepend
    >
      <slot name="prepend" />
    </template>

    <!-- Content -->
    <slot>
      <SelectorInner
        :inner-class="theme.inner({ class: mergedProps.ui?.inner })"
        :use-scroller
        :max-chips-rows
        :readonly
        :disabled
        :option-label
        :empty-value
        :multi
        :to
        :no-items-remove
        :no-truncate
        :emits
        :name="name || path || placeholder"
        :chip-props="mergedProps.chipProps"
      >
        <template
          v-if="$slots['selection-item']"
          #default="{ item, index, optionByKey, isLast, handleRemove }"
        >
          <slot
            name="selection-item"
            :item
            :index
            :option-by-key
            :is-last
            :handle-remove
            :chip-props="mergedProps.chipProps"
          />
        </template>
      </SelectorInner>
    </slot>

    <!-- Append -->
    <template #append>
      <!-- `selector-append` and `dropdown-icon` are hooks: they carry no style of their own -->
      <div
        data-slot="addon"
        class="selector-append"
        :class="addonClass"
      >
        <slot
          v-if="!noAppend"
          name="append"
        />

        <slot
          v-if="isEditable && !noDropdownIcon"
          name="dropdown-icon"
          :is-open="isPickerActive"
        >
          <div
            data-slot="dropdown-icon"
            class="dropdown-icon"
            :class="theme.dropdownIcon({ class: mergedProps.ui?.dropdownIcon })"
            aria-hidden="true"
          />
        </slot>

        <InputClearBtn
          v-if="hasClearButton"
          :clear-confirmation
          :size
          @clear="handleClear"
        />
      </div>
    </template>

    <!-- Native form value: outside the content slot, so it is there before the menu mounts and with a custom content -->
    <template v-if="name">
      <input
        v-for="key in selectedKeys"
        :key
        type="hidden"
        :name
        :value="key"
        :disabled
      >
    </template>

    <!-- Menu -->
    <slot name="menu">
      <LazySelectorMenu
        v-if="isPickerActive || selectorMenuEl"
        ref="selectorMenuEl"
        v-model:placement="placement"
        :list-id
        :control-id="inputId"
        :menu-props
        :list-props="mergedProps.listProps"
        :label="label ?? controlLabel"
        :variant="props.variant"
        :no-border="!outlined"
        :no-menu-match-width
        :reference-el
        :option-key
        :option-label
        :emit-key
        :no-filter
        :no-sort
        :clearable
        :multi
        :no-search
        :load-data="mergedProps.loadData"
        :clear-options-on-menu-hide
        :emits
        @before-hide="handleBeforeHide"
        @hide="handleHide"
        @before-show="handleBeforeShow"
        @show="handleShow"
      >
        <!-- Above -->
        <template
          v-if="$slots['menu-above']"
          #above
        >
          <slot name="menu-above" />
        </template>

        <!-- Option -->
        <template
          v-if="$slots.option"
          #option="data"
        >
          <slot
            name="option"
            v-bind="data"
          />
        </template>

        <!-- Option group -->
        <template
          v-if="$slots['option-group']"
          #option-group="data"
        >
          <slot
            name="option-group"
            v-bind="data"
          />
        </template>

        <!-- Below -->
        <template
          v-if="$slots['menu-below']"
          #below
        >
          <slot name="menu-below" />
        </template>
      </LazySelectorMenu>
    </slot>
  </Field>
</template>
