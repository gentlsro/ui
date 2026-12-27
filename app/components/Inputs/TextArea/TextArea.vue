<script setup lang="ts">
import { mergeProps } from 'vue'

// Types
import type { IInputEmits } from '../types/input-contract.type'
import type { ITextAreaExpose } from './types/text-area-expose.type'
import type { ITextAreaInputProps } from './types/text-area-props.type'

// Functions
import { useInputUtils } from '../functions/useInputUtils'
import { useInputValidationUtils } from '../functions/useInputValidationUtils'

// Theme
import { cn } from '../../../theme/tv'
import { inputAddonClass } from '../../InputWrapper/input-wrapper.theme'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<ITextAreaInputProps>(), {
  ...getComponentProps('textArea'),
})

const emits = defineEmits<IInputEmits & {
  (e: 'update:modelValue', value: ITextAreaInputProps['modelValue']): void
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
  handleClick,
  handleFocus,
  handleMouseDown,
  elMask,
} = useInputUtils({
  emit: emits,
  props,
  maskRef: toRef(props, 'mask'),
})

// Autogrow: the browser sizes the textarea to its content (`field-sizing: content`); where it can't, the autosize
// sets its height. `autogrow` can change after setup: without it the autosize has no element
const hasFieldSizing = import.meta.client && CSS.supports('field-sizing', 'content')

const autosizeElement = computed(() => {
  return props.autogrow && !hasFieldSizing ? el.value as HTMLTextAreaElement | undefined : undefined
})

useTextareaAutosize({ element: autosizeElement, input: masked })

// Turning autogrow off returns the textarea to its `rows` height
watch(() => props.autogrow, autogrow => {
  if (!autogrow) {
    (el.value as HTMLTextAreaElement | undefined)?.style.removeProperty('height')
  }
})

const textareaClass = computed(() => {
  return [
    // (no scrollbar: the field scrolls with the wheel and the keyboard, its frame stays clean)
    'grow [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
    props.autogrow ? 'resize-none field-sizing-content' : props.resize,
  ]
})

// Styles - append
const addonClass = computed(() => inputAddonClass(mergedProps.value.ui))
const wrapperUi = computed(() => ({
  ...mergedProps.value.ui,
  append: cn('items-start', mergedProps.value.ui?.append),
}))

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
    :data-focused="!isBlurred || undefined"
    :has-content
    :ui="wrapperUi"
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

    <!-- Default -->
    <template #default="{ inputClass, ariaProps }">
      <textarea
        :id="inputId"
        ref="el"
        :value="masked"
        :placeholder="placeholder"
        :readonly="readonly"
        :disabled="disabled"
        autocomplete="off"
        :name="name || path || label || placeholder"
        :rows="rows"
        :class="[inputClass, textareaClass]"
        v-bind="{ ...ariaProps, ...inputProps }"
        @focus="handleFocus"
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
        data-slot="addon"
        class="mt-(--field-pt) h-(--lineHeight)"
        :class="addonClass"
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
