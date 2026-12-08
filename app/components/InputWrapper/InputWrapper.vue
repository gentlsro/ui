<script setup lang="ts" vapor>
// Types
import type { IInputWrapperProps } from './types/input-wrapper-props.type'

// Functions
import { useInputWrapperUtils } from '../Inputs/functions/useInputWrapperUtils'
import { useInputValidationUtils } from '../Inputs/functions/useInputValidationUtils'

// Components
import InputWrapperInline from './InputWrapperInline.vue'
import InputWrapperInside from './InputWrapperInside.vue'
import InputWrapperRegular from './InputWrapperRegular.vue'

// Constants
import { INPUT_WRAPPER_DEFAULT_PROPS } from './constants/input-wrapper-default-props'

const props = withDefaults(defineProps<IInputWrapperProps>(), {
  ...getComponentProps('inputWrapper'),
})

defineEmits<{
  (e: 'label-click', ev: MouseEvent): void
}>()

// Utils
const { getInputWrapperStyleVariables } = useInputWrapperUtils()
const { issues, isRequired } = useInputValidationUtils(props)

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('inputWrapper', props)
})

// Layout
const wrapperEl = ref<HTMLDivElement>()
const isCell = computed(() => props.variant === 'cell')

const isModified = computed(() => {
  // `undefined` means no original value was given; `0`, `false` and `''` are values to compare against
  if (props.originalValue === undefined) {
    return false
  }

  return !isEqual(props.originalValue, props.modelValue)
})

const labelProps = computed(() => {
  return {
    focusInputOnLabelClick: mergedProps.value.ui?.focusInputOnLabelClick,
    hasContent: props.hasContent,
    hasError: !!issues.value.length,
    id: props.id,
    label: props.label,
    labelHint: props.labelHint,
    layout: props.layout,
    placeholder: props.placeholder,
    required: props.required,
    size: props.size,
    stackLabel: props.stackLabel,
    ui: mergedProps.value.ui,
  }
})

const wrapperClass = computed(() => {
  const wrapperClass = mergedProps.value.ui?.wrapperClass?.({
    defaults: INPUT_WRAPPER_DEFAULT_PROPS.ui.wrapperClass(),
  })

  return [
    wrapperClass,
    `wrapper--${props.size}`,
    props.cursor,
    {
      'has-content': props.hasContent,
      'has-label-inside': props.layout === 'label-inside',
      'is-inline': props.layout === 'inline',
      'is-cell': isCell.value,
    },
  ]
})

// Styles - Content
const contentClassLocal = computed(() => {
  return {
    'is-readonly': props.readonly,
    'is-disabled': props.disabled,
    'has-error': !!issues.value.length,
    'has-label': !!props.label,
    'is-modified': isModified.value,
  }
})

const contentClass = computed(() => {
  return mergedProps.value.ui?.contentClass?.({
    defaults: INPUT_WRAPPER_DEFAULT_PROPS.ui.contentClass(),
  })
})

const contentStyle = computed(() => {
  return mergedProps.value.ui?.contentStyle?.()
})

// Styles - Input
const inputClass = computed(() => {
  return mergedProps.value.ui?.inputClass?.({
    defaults: INPUT_WRAPPER_DEFAULT_PROPS.ui.inputClass(),
  })
})

const inputStyle = computed(() => {
  if (props.ui?.inputStyleObj) {
    return {
      ...props.ui.inputStyleObj,
      ...props.ui.inputStyle?.(),
    }
  }

  return mergedProps.value.ui?.inputStyle?.()
})

const wrapperStyleVariables = computed(() => {
  return getInputWrapperStyleVariables({ ...props, ...mergedProps.value })
})

// Accessibility: the input tag is rendered by the input component, so it gets these through the default slot
const slots = useSlots()
const errorId = computed(() => props.id ? `${props.id}-error` : undefined)
const hintId = computed(() => props.id ? `${props.id}-hint` : undefined)

const ariaProps = computed(() => {
  const hasIssues = !!issues.value.length
  // A consumer #hint slot replaces the hint container that carries the id, so
  // only the built-in hint is referenced
  const describedBy = [
    hasIssues && props.errorVisible ? errorId.value : undefined,
    props.hint && !slots.hint ? hintId.value : undefined,
  ].filter(Boolean)

  return {
    'aria-invalid': hasIssues ? 'true' : undefined,
    'aria-describedby': describedBy.length ? describedBy.join(' ') : undefined,
  } as const
})

// A cell keeps its row height: errors float over the content below instead of taking space
const isErrorTakingSpace = computed(() => !isCell.value && props.errorTakesSpace)

const isInputRequired = computed(() => {
  if (!isNil(props.required)) {
    return props.required
  }

  return isRequired.value
})

// Styles - Hint
const hintClass = computed(() => {
  return mergedProps.value.ui?.hintClass?.({
    defaults: INPUT_WRAPPER_DEFAULT_PROPS.ui.hintClass(),
  })
})

const hintStyle = computed(() => {
  return mergedProps.value.ui?.hintStyle?.()
})

// Styles - Error
const errorClass = computed(() => {
  return mergedProps.value.ui?.errorClass?.({
    defaults: INPUT_WRAPPER_DEFAULT_PROPS.ui.errorClass(),
  })
})

const errorStyle = computed(() => {
  return mergedProps.value.ui?.errorStyle?.()
})

// Wrapper
const WrapperComponent = computed(() => {
  switch (props.layout) {
    case 'inline':
      return InputWrapperInline

    case 'label-inside':
      return InputWrapperInside

    default:
      return InputWrapperRegular
  }
})

const wrapperProps = computed(() => {
  return {
    noBorder: props.noBorder,
    readonly: props.readonly,
    disabled: props.disabled,
    hasErrors: !!issues.value.length,
    hint: props.hint,
    size: props.size,
    hasLabel: !!props.label,
    variant: props.variant,
    ui: mergedProps.value.ui,
  }
})
defineExpose({ element: wrapperEl })
</script>

<template>
  <div
    :id="id ? `${id}-wrapper` : undefined"
    ref="wrapperEl"
    class="wrapper group/wrapper"
    :class="wrapperClass"
    :style="wrapperStyleVariables"
    data-cy="input-field"
  >
    <Component
      :is="WrapperComponent"
      v-bind="wrapperProps"
      class="wrapper__body"
      :class="[contentClassLocal, contentClass]"
      :style="contentStyle"
    >
      <!-- Label -->
      <template
        v-if="label"
        #label
      >
        <slot
          name="label"
          :label-props
          :required="isInputRequired"
        >
          <InputLabel
            v-bind="labelProps"
            :required="isInputRequired"
            @click="$emit('label-click', $event)"
          />
        </slot>
      </template>

      <!-- Prepend -->
      <template
        v-if="$slots.prepend"
        #prepend
      >
        <slot name="prepend" />
      </template>

      <!-- Input -->
      <template #input>
        <slot
          :input-class
          :input-style
          :aria-props
        />
      </template>

      <!-- Loading -->
      <template
        v-if="loading"
        #loading
      >
        <LoaderBlock
          size="h-5 w-5"
          class="loading"
        />
      </template>

      <!-- Append -->
      <template
        v-if="$slots.append"
        #append
      >
        <slot name="append" />
      </template>

      <!-- Error -->
      <template
        v-if="errorVisible && issues?.length"
        #error
      >
        <InputErrorContainer
          :id="errorId"
          :error-takes-space="isErrorTakingSpace"
          :errors="issues"
          :class="errorClass"
          :style="errorStyle"
        />
      </template>

      <!-- Hint -->
      <template
        v-if="hint || $slots.hint"
        #hint
      >
        <slot name="hint">
          <InputHintContainer
            v-if="hint"
            :id="hintId"
            :hint
            :class="hintClass"
            :style="hintStyle"
          />
        </slot>
      </template>
    </Component>

    <!-- Marker -->
    <div
      v-if="marker"
      class="marker"
      :class="marker?.color ?? 'bg-primary'"
    >
      <Tooltip>
        {{ marker?.text }}
      </Tooltip>
    </div>

    <slot name="menu" />
  </div>
</template>

<style lang="scss" scoped>
.wrapper {
  @apply relative flex flex-col;

  .wrapper__body {
    @apply relative;
    margin: var(--bodyMargin);

    &.is-readonly,
    &.is-disabled {
      :slotted(.control) {
        @apply cursor-default;
      }

      &::after {
        @apply border-dashed;
      }
    }

    :slotted(.control) {
      // WebKit's native control cursor must inherit the wrapper's editable state.
      @apply bg-inherit outline-none rounded-$borderRadius min-h-inherit cursor-inherit;

      font-size: var(--fontSize);
      line-height: var(--lineHeight);
      padding: var(--padding);
      margin: var(--margin);
    }
  }

  &:not(.has-content) {
    :slotted(> .control) {
      @apply color-true-gray-400;
    }

    &:not(:focus-within) {
      :slotted(> .control) {
        @apply '!color-transparent';
      }
    }
  }

  .marker {
    @apply cursor-help z-15 absolute top-1 right-2 w-2 h-2 rounded-full;
  }
}
</style>
