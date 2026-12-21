<script setup lang="ts">
import { mergeProps } from 'vue'
import type { NonUndefined } from 'utility-types'

// Functions
import { useInputUtils } from '../functions/useInputUtils'
import { useInputValidationUtils } from '../functions/useInputValidationUtils'

// Types
import type { IInputEmits, IInputExpose } from '../types/input-contract.type'
import type { IIconInputProps } from './types/icon-input-props.type'

// Constants
import { inputAddonClass } from '../../InputWrapper/input-wrapper.theme'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<IIconInputProps>(), {
  ...getComponentProps('iconInput'),
})

const emits = defineEmits<IInputEmits & {
  (e: 'update:modelValue', val?: string | undefined | null): void
}>()

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('iconInput', props)
})

// Layout
const readonly = toRef(props, 'readonly')
const menuProxyEl = useTemplateRef('menuProxyEl')
const referenceEl = ref<HTMLDivElement>()
const wrapperEl = useTemplateRef('wrapperEl')

const {
  el,
  inputId,
  wrapperProps,
  hasContent,
  hasClearableBtn,
  label,
  masked,
  model,
  originalModel,
  isBlurred,
  isTouched,
  handleBlur,
  handleKeydown,
  handleClickWrapper,
  handleFocusOrClick,
  handleMouseDown,
  focus,
  select,
  blur,
  clear,
  getInputElement,
} = useInputUtils({
  emit: emits,
  props,
  maskRef: ref({ mask: /.*/ }),
  menuElRef: menuProxyEl,
  preventFocusOnTouch: true,
})

const ignoredEls = computed(() => [
  `#${inputId}-wrapper [data-focusable]`,
])

// Wrapper class
const wrapperClass = computed(() => {
  return !isBlurred.value ? 'is-focused' : ''
})

// Picker
const isPickerActive = ref(false)
const uiStore = useUIStore()
const openedByTouch = ref(false)

watch(isPickerActive, active => {
  if (active) {
    const type = uiStore.lastPointerDownType
    openedByTouch.value = type === 'touch' || type === 'pen'
  }
})

// A picked icon is the value, not a draft: it saves at once, even where typing saves on blur (`cell`)
function handlePickIcon(icon?: string | null) {
  originalModel.value = icon
  isPickerActive.value = false
}

// Icon
const iconClassBySize = {
  xs: { size: 16 },
  sm: { size: 18 },
  md: { size: 22 },
  lg: { size: 26 },
} as Record<NonUndefined<IIconInputProps['size']>, { size: number }>

const iconSize = computed(() => {
  return iconClassBySize[props.size ?? 'md']
})

// Styles - append
const appendClass = computed(() => inputAddonClass(mergedProps.value.ui))

// Validations
const { path } = useInputValidationUtils(props)

// Picker anchor
onMounted(() => {
  referenceEl.value = wrapperEl.value?.element
    ?.querySelector<HTMLDivElement>('.input-wrapper-border') ?? undefined
})

defineExpose({
  isTouched: () => isTouched.value,
  focus,
  select,
  blur,
  clear,
  getInputElement,
} satisfies IInputExpose)
</script>

<template>
  <InputWrapper
    v-bind="mergeProps(wrapperProps, $attrs, { '.focus': focus })"
    :id="inputId"
    ref="wrapperEl"
    :class="wrapperClass"
    :has-content
    :ui="mergedProps.ui"
    @click="handleClickWrapper"
  >
    <template
      v-if="$slots.label"
      #label="labelProps"
    >
      <slot
        name="label"
        v-bind="labelProps"
      />
    </template>

    <template #prepend>
      <slot
        name="prepend"
        :clear="clear"
        :focus="focus"
      />
      <div class="flex items-center justify-center w-6 h-6 ml-2">
        <IconPickerIcon
          v-if="model"
          :name="model"
          :size="iconSize.size"
        />

        <div
          v-else
          class="border-1 border-ca rounded-custom w-6 h-6"
        />
      </div>
    </template>

    <template #default="{ inputClass, ariaProps }">
      <input
        :id="inputId"
        ref="el"
        :value="masked"
        class="flex-1"
        :placeholder
        :readonly
        :disabled
        autocomplete="off"
        autocorrect="off"
        autocapitalize="off"
        spellcheck="false"
        :name="name || path || label || placeholder"
        :class="inputClass"
        v-bind="{ ...ariaProps, ...inputProps }"
        @mousedown="handleMouseDown"
        @focus="handleFocusOrClick"
        @blur="handleBlur"
        @keydown="handleKeydown"
      >

      <!-- A menu on every screen, not a dialog on phones: the search is typed in the field, which a modal dialog
           would make inert -->
      <Menu
        ref="menuProxyEl"
        v-model="isPickerActive"
        manual
        tabindex="-1"
        :reference-target="referenceEl"
        :ignore-click-outside="ignoredEls"
        no-uplift
        placement="bottom-start"
      >
        <IconPicker
          v-model="model"
          v-model:search="model"
          :no-search="!openedByTouch"
          :search-input-props="{ autofocus: false }"
          :min-search-length
          class="w-auto"
          :ui="mergedProps.ui"
          @update:model-value="handlePickIcon"
        />
      </Menu>
    </template>

    <template
      v-if="$slots.hint"
      #hint
    >
      <slot name="hint" />
    </template>

    <template #append>
      <div
        data-slot="addon"
        :class="appendClass"
      >
        <slot
          name="append"
          :clear="clear"
          :focus="focus"
        />

        <InputClearBtn
          v-if="hasClearableBtn && model && model !== emptyValue"
          :clear-confirmation
          :size
          @clear="clear()"
        />
      </div>
    </template>
  </InputWrapper>
</template>
