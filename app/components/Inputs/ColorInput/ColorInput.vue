<script setup lang="ts">
import { mergeProps } from 'vue'
// Types
import type { IInputEmits } from '../types/input-contract.type'
import type { IColorInputExpose } from './types/color-input-expose.type'
import type { IColorInputProps } from './types/color-props.type'

// Functions
import { useInputUtils } from '../functions/useInputUtils'
import { useColors } from '../../../composables/useColors'
import { useInputValidationUtils } from '../functions/useInputValidationUtils'

// Constants
import { inputAddonClass } from '../../InputWrapper/input-wrapper.theme'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<IColorInputProps>(), {
  ...getComponentProps('colorInput'),
})

const emits = defineEmits<IInputEmits & {
  (e: 'update:modelValue', val?: string | undefined | null): void
}>()

// Utils
const { getColor, rgbaToHex, isRgba, isHex, getTwNameFromHex } = useColors()

const mergedProps = computed(() => {
  return getComponentMergedProps('colorInput', props)
})

// Layout
const wrapperEl = useTemplateRef('wrapperEl')
const menuProxyEl = useTemplateRef('menuProxyEl')
const referenceEl = ref<HTMLDivElement>()
const isPickerActive = ref(false)
const size = toRef(props, 'size')
const readonly = toRef(props, 'readonly')

const ignoredEls = computed(() => [
  `#${inputId}-wrapper [data-focusable]`,
])

const colorSelected = computed(() => {
  if (!model.value) {
    return undefined
  }

  const _isHex = isHex(model.value)

  if (_isHex) {
    return model.value
  }

  const _isRgba = isRgba(model.value)

  if (_isRgba) {
    return rgbaToHex(model.value)
  }

  return getColor(model.value.replace(/-/g, '.'), undefined, true)
})

const previewStyle = computed(() => {
  if (!model.value) {
    return undefined
  }

  if (model.value === 'transparent') {
    return {
      backgroundImage:
        'conic-gradient(#d1d5db 25%, #f8fafc 0 50%, #d1d5db 0 75%, #f8fafc 0)',
      backgroundSize: '8px 8px',
    }
  }

  if (isRgba(model.value)) {
    return {
      backgroundColor: model.value,
      backgroundImage: `linear-gradient(${model.value}, ${model.value}), conic-gradient(#d1d5db 25%, #f8fafc 0 50%, #d1d5db 0 75%, #f8fafc 0)`,
      backgroundSize: 'auto, 8px 8px',
    }
  }

  return { backgroundColor: colorSelected.value }
})

const colorSelectedTw = computed(() => {
  if (!model.value) {
    return undefined
  }

  return getTwNameFromHex(model.value.toLowerCase())
})

/** `palette-scale` as in Tailwind / Uno (e.g. `blue-600`, `purple.500`, `rose-DEFAULT`) */
const TW_LIKE_COLOR_TOKEN = /^[a-z][a-z0-9]*[.-](?:\d{1,3}|DEFAULT)$/i

function handleInputBlur(ev: FocusEvent) {
  if (!props.transformTw || typeof model.value !== 'string') {
    handleBlur(ev)

    return
  }

  const raw = model.value.trim()

  if (!raw || isHex(raw) || isRgba(raw) || !TW_LIKE_COLOR_TOKEN.test(raw)) {
    handleBlur(ev)

    return
  }

  const transformedColor = getColor(raw.replace(/-/g, '.'), undefined, true)

  if (transformedColor) {
    model.value = transformedColor
  }

  nextTick(() => handleBlur(ev))
}

function handlePickColor(color?: string) {
  originalModel.value = color

  if (props.autoClose) {
    isPickerActive.value = false
  }
}

// Input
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

// Wrapper class
const wrapperClass = computed(() => {
  return !isBlurred.value ? 'is-focused' : ''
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
} satisfies IColorInputExpose)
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
    <template #prepend>
      <slot
        name="prepend"
        :clear="clear"
        :focus="focus"
      />
      <div
        class="rounded-custom border-1 border-ca"
        :class="size === 'xs' ? 'w-5 h-5 ml-1.5' : 'w-6 h-6 ml-2'"
        :style="previewStyle"
        data-cy="color-picker-preview"
      />
    </template>

    <template
      v-if="$slots.label"
      #label="{ labelProps, required }"
    >
      <slot
        name="label"
        :label-props
        :required
      />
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
        @blur="handleInputBlur"
        @keydown="handleKeydown"
      >

      <MenuProxy
        ref="menuProxyEl"
        v-model="isPickerActive"
        manual
        tabindex="-1"
        :fit="false"
        placement="bottom-start"
        :reference-target="referenceEl"
        :ignore-click-outside="ignoredEls"
        :ui="{ base: 'h-auto w-auto' }"
        no-uplift
      >
        <ColorPicker
          v-model="model"
          :auto-close
          :rgba
          :tw
          :disallowed-colors
          @update:model-value="handlePickColor"
        />
      </MenuProxy>
    </template>

    <template
      v-if="$slots.hint"
      #hint
    >
      <slot name="hint" />
    </template>

    <!-- Append -->
    <template
      v-if="$slots.append || hasClearableBtn || colorSelectedTw"
      #append
    >
      <div
        :class="appendClass"
      >
        <span
          v-if="colorSelectedTw"
          class="shrink-0 text-[0.6875rem] tracking-wide text-ca"
        >
          {{ colorSelectedTw }}
        </span>

        <slot
          name="append"
          :clear="clear"
          :focus="focus"
        />

        <InputClearBtn
          v-if="hasClearableBtn"
          :clear-confirmation
          :size
          @clear="clear()"
        />
      </div>
    </template>
  </InputWrapper>
</template>
