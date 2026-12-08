<script setup lang="ts" vapor>
import { mergeProps } from 'vue'

// Types
import type { ITextAreaExpose } from './types/text-area-expose.type'
import type { ITextAreaInputProps } from './types/text-area-props.type'

// Functions
import { useInputUtils } from '../functions/useInputUtils'
import { useInputValidationUtils } from '../functions/useInputValidationUtils'

// Constants
import { INPUT_WRAPPER_DEFAULT_PROPS } from '../../InputWrapper/constants/input-wrapper-default-props'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<ITextAreaInputProps>(), {
  ...getComponentProps('textArea'),
})

const emits = defineEmits<{
  (e: 'clear'): void
  (e: 'update:modelValue', value: ITextAreaInputProps['modelValue']): void
  (e: 'blur', event: FocusEvent): void
  (e: 'focus'): void
}>()

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('textArea', props)
})

// Layout
const readonly = toRef(props, 'readonly')

const {
  el,
  inputId,
  masked,
  wrapperProps,
  hasClearableBtn,
  hasContent,
  isBlurred,
  label,
  isTouched,
  focus,
  select,
  blur,
  clear,
  getInputElement,
  handleBlur,
  handleKeydown,
  handleClickWrapper,
  handleFocusOrClick,
  elMask,
} = useInputUtils({
  emit: emits,
  props,
  maskRef: toRef(props, 'mask'),
})

// `autogrow` can change after setup: without it the autosize has no element
const autosizeElement = computed(() => {
  return props.autogrow ? el.value as HTMLTextAreaElement | undefined : undefined
})

useTextareaAutosize({ element: autosizeElement, input: masked })

// Turning autogrow off returns the textarea to its `rows` height
watch(() => props.autogrow, autogrow => {
  if (!autogrow) {
    (el.value as HTMLTextAreaElement | undefined)?.style.removeProperty('height')
  }
})

const resizeClass = computed(() => {
  return props.autogrow ? 'resize-none' : props.resize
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

// Validation
const { path } = useInputValidationUtils(props)

defineExpose({
  isTouched: () => isTouched.value,
  focus,
  select,
  blur,
  clear,
  getInputElement,
  updateMask: fnc => {
    if (elMask.value) {
      fnc(elMask.value)
    }
  },
} satisfies ITextAreaExpose)
</script>

<template>
  <InputWrapper
    v-bind="mergeProps(wrapperProps, $attrs)"
    :id="inputId"
    :class="wrapperClass"
    :has-content
    :ui="mergedProps.ui"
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

    <!-- Default -->
    <template #default="{ inputClass, inputStyle, ariaProps }">
      <textarea
        :id="inputId"
        ref="el"
        flex="grow"
        :value="masked"
        :placeholder="placeholder"
        :readonly="readonly"
        :disabled="disabled"
        autocomplete="off"
        :name="name || path || label || placeholder"
        class="control"
        :rows="rows"
        :class="[inputClass, resizeClass]"
        :style="inputStyle"
        v-bind="{ ...ariaProps, ...inputProps }"
        @focus="handleFocusOrClick"
        @blur="handleBlur"
        @keydown="handleKeydown"
      />

      <slot name="inner" />
    </template>

    <template
      v-if="$slots.append || hasClearableBtn"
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

        <InputClearBtn
          v-if="hasClearableBtn"
          :clear-confirmation
          :size
          class="self-start m-t-1.5"
          @clear="clear()"
        />
      </div>
    </template>

    <template
      v-if="$slots.hint"
      #hint
    >
      <slot name="hint" />
    </template>

    <!-- Keep the tooltip outside the replaceable layout subtree. -->
    <template
      v-if="tooltip || $slots.tooltip || $slots.menu"
      #menu
    >
      <!-- Tooltip -->
      <Menu
        v-if="tooltip || !!$slots.tooltip"
        :model-value="!isBlurred"
        manual
        placement="right"
        :fallback-placements="['bottom']"
        :reference-target="el"
        :no-arrow="false"
        no-uplift
        v-bind="tooltipProps"
      >
        <slot name="tooltip">
          {{ tooltip }}
        </slot>
      </Menu>
      <slot name="menu" />
    </template>
  </InputWrapper>
</template>

<style lang="scss" scoped>
textarea {
  -ms-overflow-style: none;
  scrollbar-width: none;
}

textarea::-webkit-scrollbar {
  display: none;
}
</style>
