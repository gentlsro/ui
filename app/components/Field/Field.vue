<script setup lang="ts" vapor>
// Types
import type { IFieldProps } from './types/field-props.type'

// Functions
import { useFieldUtils } from './functions/useFieldUtils'
import { useInputWrapperUtils } from '../Inputs/functions/useInputWrapperUtils'
import { useInputValidationUtils } from '../Inputs/functions/useInputValidationUtils'

// Constants
import { INPUT_WRAPPER_DEFAULT_PROPS } from '../InputWrapper/constants/input-wrapper-default-props'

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
    :ui="mergedProps.ui"
    error-visible
    :has-content
    @click="$emit('click', $event)"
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

    <template #default="{ inputClass, inputStyle, ariaProps }">
      <span
        :id="inputId"
        ref="el"
        class="control w-full"
        :class="[
          inputClass,
          { 'is-placeholder': !hasContent && placeholder },
        ]"
        :style="inputStyle"
        tabindex="0"
        v-bind="ariaProps"
        :readonly
        :disabled
        :data-placeholder="placeholder"
        :name="name || path || label || placeholder"
        @focus="$emit('focus', $event)"
        @blur="$emit('blur', $event)"
      >
        <slot />
      </span>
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

<style scoped lang="scss">
.is-placeholder {
  @apply relative;

  &::after {
    @apply absolute inset-0 flex items-center pointer-events-none color-[#9ca3af];

    content: attr(data-placeholder);
    font-size: inherit;
    line-height: inherit;
    padding: inherit;
  }
}

.wrapper {
  &--xs {
    :deep(.input-wrapper__input) {
      @apply min-h-7;
    }
  }

  &--sm {
    :deep(.input-wrapper__input) {
      @apply min-h-8;
    }
  }

  &--md {
    :deep(.input-wrapper__input) {
      @apply min-h-10;
    }
  }

  &--lg {
    :deep(.input-wrapper__input) {
      @apply min-h-12;
    }
  }
}
</style>
