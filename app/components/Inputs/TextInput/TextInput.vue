<script setup lang="ts">
import { mergeProps } from 'vue'
// Types
import type { IInputEmits } from '../types/input-contract.type'
import type { ITextInputExpose } from './types/text-input-expose.type'
import type { ITextInputProps } from './types/text-input-props.type'

// Functions
import { useInputUtils } from '../functions/useInputUtils'
import { useInputValidationUtils } from '../functions/useInputValidationUtils'

// Theme
import { inputAddonClass } from '../../InputWrapper/input-wrapper.theme'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<ITextInputProps>(), {
  ...getComponentProps('textInput'),
})

const emits = defineEmits<IInputEmits & {
  (e: 'update:modelValue', val?: string | undefined | null): void
  (e: 'enter', event: KeyboardEvent): void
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
  handleClick,
  handleFocus,
  handleMouseDown,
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

// Tooltip ~ its code loads on the first focus
const isTooltipUsed = ref(false)

watch(isBlurred, isBlurred => {
  isTooltipUsed.value ||= !isBlurred
})

const eyeBtnProps = computed(() => {
  const _props = {
    size: 'auto',
    color: 'ca',
    icon: isValueTemporaryVisible.value ? 'i-lucide:eye' : 'i-lucide:eye-off',
    tabindex: '-1',
  } as IBtnProps

  switch (props.size) {
    case 'xs':
      _props.icon += ' size-3.5'

      break

    case 'sm':
      _props.icon += ' size-4'

      break

    case 'lg':
      _props.icon += ' size-6'

      break

    default:
      _props.icon += ' size-4.5'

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

// Styles - append
const addonClass = computed(() => inputAddonClass(mergedProps.value.ui))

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
    :data-focused="!isBlurred || undefined"
    :has-content
    .focus="focus"
    @mousedown="handleMouseDown"
    @click="handleClick"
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

    <template #default="{ inputClass, ariaProps }">
      <input
        :id="inputId"
        ref="el"
        :value="masked"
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
        class="flex-1"
        :class="[inputClass, { 'custom-enter': !!customEnter }]"
        v-bind="{ ...ariaProps, ...inputProps }"
        @focus="handleFocus"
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
        data-slot="addon"
        :class="addonClass"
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
      <LazyMenu
        v-if="isTooltipUsed"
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
      </LazyMenu>
    </template>
  </InputWrapper>
</template>
