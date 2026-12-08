<script setup lang="ts" vapor>
import { mergeProps } from 'vue'
// Types
import type { ITextInputExpose } from './types/text-input-expose.type'
import type { ITextInputProps } from './types/text-input-props.type'

// Functions
import { useInputUtils } from '../functions/useInputUtils'
import { useInputValidationUtils } from '../functions/useInputValidationUtils'

// Constants
import { INPUT_WRAPPER_DEFAULT_PROPS } from '../../InputWrapper/constants/input-wrapper-default-props'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<ITextInputProps>(), {
  ...getComponentProps('textInput'),
})

const emits = defineEmits<{
  (e: 'update:modelValue', val?: string | undefined | null): void
  (e: 'focus'): void
  (e: 'blur', ev: FocusEvent): void
  (e: 'enter', event: KeyboardEvent): void
  (e: 'clear'): void
}>()

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('textInput', props)
})

// Layout
const wrapperEl = useTemplateRef<{ element?: HTMLElement | null }>('wrapperEl')
const readonly = toRef(props, 'readonly')
const isValueTemporaryVisible = ref(false)

const wrapperElDom = computed(() => {
  return wrapperEl.value?.element
})

const {
  el,
  inputId,
  masked,
  setTypedValue,
  wrapperProps,
  hasContent,
  isBlurred,
  hasClearableBtn,
  label,
  isTouched,
  handleBlur,
  handleKeydown,
  handleClickWrapper,
  handleFocusOrClick,
  focus,
  select,
  blur,
  clear,
  getInputElement,
} = useInputUtils({
  emit: emits,
  props,
  maskRef: toRef(props, 'mask'),
  maskEventHandlers: props.maskEventHandlers,
})

const eyeBtnProps = computed(() => {
  const _props = {
    size: 'auto',
    color: 'ca',
    icon: isValueTemporaryVisible.value ? 'i-eva:eye-fill' : 'i-eva:eye-off-fill',
    tabindex: '-1',
  } as IBtnProps

  switch (props.size) {
    case 'xs':
      _props.icon += ' w-3.5 h-3.5'

      break

    case 'sm':
      _props.icon += ' w-4 h-4'

      break

    case 'md':
      _props.icon += ' w-4.5 h-4.5'

      break

    case 'lg':
      _props.icon += ' w-6 h-6'

      break

    default:
      _props.icon += ' w-4.5 h-4.5'

      break
  }

  return _props
})

const hasCopyBtn = computed(() => {
  return props.readonly
    && !props.disabled
    && !props.noCopy
    && props.variant !== 'cell'
    && hasContent.value
})

const inputType = computed(() => {
  return props.inputType || props.type
})

// Wrapper class
const wrapperClass = computed(() => {
  return !isBlurred.value ? 'is-focused' : ''
})

// Styles - append
const appendClass = computed(() => {
  return mergedProps.value.ui?.appendClass?.({
    defaults: INPUT_WRAPPER_DEFAULT_PROPS.ui.appendClass(),
  })
})

// Styles - append
const appendStyle = computed(() => {
  return mergedProps.value.ui?.appendStyle?.()
})

// Validations
const { path } = useInputValidationUtils(props)

defineExpose({
  isTouched: () => isTouched.value,
  focus,
  select,
  blur,
  clear,
  getInputElement,
  sync: setTypedValue,
} satisfies ITextInputExpose)
</script>

<template>
  <InputWrapper
    v-bind="mergeProps(wrapperProps, $attrs)"
    :id="inputId"
    ref="wrapperEl"
    :ui="mergedProps.ui"
    :class="wrapperClass"
    :has-content
    .focus="focus"
    @click="handleClickWrapper"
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

    <!-- Prepend -->
    <template
      v-if="$slots.prepend"
      #prepend
    >
      <slot
        name="prepend"
        :clear="clear"
        :focus="focus"
      />
    </template>

    <template #default="{ inputClass, inputStyle, ariaProps }">
      <input
        :id="inputId"
        ref="el"
        :value="masked"
        flex="1"
        :type="isValueTemporaryVisible ? 'text' : inputType"
        :inputmode
        :placeholder
        :readonly
        :disabled
        autocomplete="off"
        autocorrect="off"
        autocapitalize="off"
        spellcheck="false"
        :name="name || path || label || placeholder"
        class="control"
        :class="[inputClass, { 'custom-enter': !!customEnter }]"
        :style="inputStyle"
        v-bind="{ ...ariaProps, ...inputProps }"
        @focus="handleFocusOrClick"
        @blur="handleBlur"
        @keydown="handleKeydown"
        @keypress.enter="$emit('enter', $event)"
      >
    </template>

    <!-- Hint -->
    <template
      v-if="$slots.hint"
      #hint
    >
      <slot name="hint" />
    </template>

    <!-- Append -->
    <template
      v-if="$slots.append || hasCopyBtn || clearable || inputType === 'password'"
      #append
    >
      <div
        :class="appendClass"
        :style="appendStyle"
      >
        <slot
          name="append"
          :clear="clear"
          :focus="focus"
        />

        <Btn
          v-if="inputType === 'password'"
          v-bind="eyeBtnProps"
          :aria-label="isValueTemporaryVisible ? $t('general.hidePassword') : $t('general.showPassword')"
          @click="isValueTemporaryVisible = !isValueTemporaryVisible"
        />

        <InputClearBtn
          v-if="hasClearableBtn"
          :clear-confirmation
          :size
          @clear="clear()"
        />

        <CopyBtn
          v-if="hasCopyBtn"
          :size="size"
          :model-value="masked"
        />
      </div>
    </template>
    <!-- Keep the tooltip outside the replaceable layout subtree. -->
    <template
      v-if="tooltip || $slots.tooltip"
      #menu
    >
      <!-- Tooltip -->
      <Menu
        v-if="tooltip || !!$slots.tooltip"
        :model-value="!isBlurred"
        manual
        placement="right"
        :fallback-placements="['bottom']"
        :reference-target="wrapperElDom"
        :no-arrow="false"
        no-uplift
        v-bind="tooltipProps"
      >
        <slot name="tooltip">
          {{ tooltip }}
        </slot>
      </Menu>
    </template>
  </InputWrapper>
</template>
