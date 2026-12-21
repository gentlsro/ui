<script setup lang="ts">
// Types
import type { IFieldProps } from './types/field-props.type'

// Functions
import { useFieldUtils } from './functions/useFieldUtils'
import { useInputWrapperUtils } from '../Inputs/functions/useInputWrapperUtils'
import { useInputValidationUtils } from '../Inputs/functions/useInputValidationUtils'

// Theme
import { cn } from '../../theme/tv'
import { fieldTheme } from './field.theme'

const props = withDefaults(defineProps<IFieldProps>(), {
  ...getComponentProps('field'),
})

defineEmits<{
  (e: 'focus', ev: FocusEvent | MouseEvent): void
  (e: 'blur', ev: FocusEvent | MouseEvent): void
  (e: 'click', ev: MouseEvent): void
}>()

// Utils
const { el, inputId } = useFieldUtils({ props })
const { path } = useInputValidationUtils(props)
const { getInputWrapperProps } = useInputWrapperUtils()

const mergedProps = computed(() => {
  return getComponentMergedProps('field', props)
})

const wrapperEl = useTemplateRef<{ element: HTMLDivElement }>('wrapperEl')

// Wrapper
const wrapperProps = getInputWrapperProps(props)

const hasContent = computed(() => {
  if (props.noContent) {
    return false
  }

  if (!isNil(props.hasContent)) {
    return props.hasContent
  }

  return !!(props.placeholder || !!props.modelValue)
})

const isPlaceholderShown = computed(() => !hasContent.value && !!props.placeholder)

// Styles: Field's parts merge under the shell's `field` and `control`
const theme = computed(() => fieldTheme({
  size: props.size,
  placeholder: isPlaceholderShown.value,
  filled: props.variant === 'filled',
}))

const ui = computed(() => {
  const own = mergedProps.value.ui

  return {
    ...own,
    field: theme.value.field({ class: own?.field }),
  }
})

defineExpose({
  element: computed(() => wrapperEl.value?.element),
  controlElement: el,
  focus: () => el.value?.focus(),
  blur: () => el.value?.blur(),
})
</script>

<template>
  <InputWrapper
    v-bind="wrapperProps"
    :id="inputId"
    ref="wrapperEl"
    :ui
    error-visible
    :has-content
    @click="!disabled && $emit('click', $event)"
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
      <slot name="prepend" />
    </template>

    <template #default="{ inputClass, ariaProps }">
      <span
        :id="inputId"
        ref="el"
        :class="cn(inputClass, theme.control())"
        :tabindex="disabled ? undefined : 0"
        :aria-disabled="disabled || undefined"
        :aria-readonly="readonly || undefined"
        v-bind="{
          ...ariaProps,
          ...controlAttrs,
          readonly,
          disabled,
          name: name || path || label || placeholder,
        }"
        :data-placeholder="placeholder"
        :data-placeholder-shown="isPlaceholderShown || undefined"
        @focus="$emit('focus', $event)"
        @blur="$emit('blur', $event)"
      >
        <slot />
      </span>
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
      v-if="$slots.append || (!readonly && !disabled)"
      #append
    >
      <slot name="append" />
    </template>
  </InputWrapper>
</template>
