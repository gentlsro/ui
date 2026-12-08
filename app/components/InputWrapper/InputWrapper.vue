<script setup lang="ts" vapor>
// Types
import type { IInputWrapperProps } from './types/input-wrapper-props.type'

// Functions
import { useInputWrapperUtils } from '../Inputs/functions/useInputWrapperUtils'
import { useInputValidationUtils } from '../Inputs/functions/useInputValidationUtils'

// Theme
import { inputWrapperTheme } from './input-wrapper.theme'

// Components
import InputWrapperInline from './InputWrapperInline.vue'
import InputWrapperInside from './InputWrapperInside.vue'
import InputWrapperRegular from './InputWrapperRegular.vue'

const props = withDefaults(defineProps<IInputWrapperProps>(), {
  ...getComponentProps('inputWrapper'),
})

defineEmits<{
  (e: 'label-click', ev: MouseEvent): void
}>()

// Utils
const { getInputWrapperStyleVariables } = useInputWrapperUtils()
const { issues, isRequired } = useInputValidationUtils(props)

const mergedProps = computed(() => {
  return getComponentMergedProps('inputWrapper', props)
})

// Layout
const wrapperEl = ref<HTMLDivElement>()
const isCell = computed(() => props.variant === 'cell')
const hasIssues = computed(() => !!issues.value.length)

const isModified = computed(() => {
  // `undefined` means no original value was given; `0`, `false` and `''` are values to compare against
  if (props.originalValue === undefined) {
    return false
  }

  return !isEqual(props.originalValue, props.modelValue)
})

const isInputRequired = computed(() => {
  if (!isNil(props.required)) {
    return props.required
  }

  return isRequired.value
})

const labelProps = computed(() => {
  return {
    focusInputOnLabelClick: props.focusInputOnLabelClick,
    hasContent: props.hasContent,
    invalid: hasIssues.value,
    id: props.id,
    label: props.label,
    labelHint: props.labelHint,
    labelInlineWidth: props.labelInlineWidth,
    layout: props.layout,
    placeholder: props.placeholder,
    required: props.required,
    size: props.size,
    stackLabel: props.stackLabel,
    ui: mergedProps.value.ui?.label ? { base: mergedProps.value.ui.label } : undefined,
  }
})

// Styles
const theme = computed(() => {
  return inputWrapperTheme({
    layout: props.layout,
    size: props.size,
    cell: isCell.value,
    readonly: !!props.readonly,
    disabled: !!props.disabled,
    invalid: hasIssues.value,
    noBorder: !!props.noBorder,
  })
})

const ui = computed(() => {
  const own = mergedProps.value.ui

  return {
    base: theme.value.base({ class: [props.cursor, own?.base] }),
    body: theme.value.body({ class: own?.body }),
    box: theme.value.box({ class: own?.box }),
    border: theme.value.border({ class: own?.border }),
    prepend: theme.value.prepend({ class: own?.prepend }),
    field: theme.value.field({ class: own?.field }),
    control: theme.value.control({ class: own?.control }),
    loading: theme.value.loading({ class: own?.loading }),
    append: theme.value.append({ class: own?.append }),
    hint: theme.value.hint({ class: own?.hint }),
    error: theme.value.error({ class: own?.error }),
    marker: theme.value.marker({ class: [own?.marker, props.marker?.color] }),
  }
})

const wrapperStyleVariables = computed(() => {
  return getInputWrapperStyleVariables(props)
})

// Accessibility: the input tag is rendered by the input component, so it gets these through the default slot
const slots = useSlots()
const errorId = computed(() => props.id ? `${props.id}-error` : undefined)
const hintId = computed(() => props.id ? `${props.id}-hint` : undefined)

const ariaProps = computed(() => {
  // A consumer #hint slot replaces the hint container that carries the id, so
  // only the built-in hint is referenced
  const describedBy = [
    hasIssues.value && props.errorVisible ? errorId.value : undefined,
    props.hint && !slots.hint ? hintId.value : undefined,
  ].filter(Boolean)

  return {
    'aria-invalid': hasIssues.value ? 'true' : undefined,
    'aria-describedby': describedBy.length ? describedBy.join(' ') : undefined,
    'data-slot': 'control',
  } as const
})

// A cell keeps its row height: errors float over the content below instead of taking space
const isErrorTakingSpace = computed(() => !isCell.value && props.errorTakesSpace)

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

defineExpose({ element: wrapperEl })
</script>

<template>
  <!-- `wrapper`, `wrapper--<size>`, `wrapper__body`, `control` and the layouts' `input-wrapper*` classes are hooks
       (Selector, focus handling, Table): they carry no style of their own -->
  <div
    :id="id ? `${id}-wrapper` : undefined"
    ref="wrapperEl"
    data-slot="input-wrapper"
    :data-layout="layout"
    :data-size="size"
    :data-variant="variant"
    :data-filled="hasContent || undefined"
    :data-invalid="hasIssues || undefined"
    :data-disabled="disabled || undefined"
    :data-readonly="readonly || undefined"
    :data-modified="isModified || undefined"
    :data-required="isInputRequired || undefined"
    class="wrapper"
    :class="[`wrapper--${size}`, ui.base]"
    :style="wrapperStyleVariables"
    data-cy="input-field"
  >
    <Component
      :is="WrapperComponent"
      :ui
      :has-label="!!label"
      class="wrapper__body"
      :class="ui.body"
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
          :input-class="ui.control"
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
          :class="ui.error"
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
            :class="ui.hint"
          />
        </slot>
      </template>
    </Component>

    <!-- Marker -->
    <Tooltip v-if="marker">
      <template #trigger="{ props }">
        <div
          data-slot="marker"
          :class="ui.marker"
          v-bind="props"
        />
      </template>

      {{ marker?.text }}
    </Tooltip>

    <slot name="menu" />
  </div>
</template>
