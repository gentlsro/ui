<script setup lang="ts" vapor>
// Types
import type { IInputWrapperProps } from './types/input-wrapper-props.type'

// Functions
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
    :data-label="!!label || undefined"
    :data-prefer-margin="preferMargin || undefined"
    :data-filled="hasContent || undefined"
    :data-invalid="hasIssues || undefined"
    :data-disabled="disabled || undefined"
    :data-readonly="readonly || undefined"
    :data-modified="isModified || undefined"
    :data-required="isInputRequired || undefined"
    class="wrapper"
    :class="[`wrapper--${size}`, ui.base]"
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

<style>
/* The field's metrics by size and layout, as gentl-solid's Field: the box height (`--field-h`), the horizontal
   padding (`--field-px`), the value's font size and line height. The control's vertical padding centres the line in
   the box; with a label inside it sits under the label instead (`--field-pt` / `--field-pb`). `preferMargin` moves
   that space from padding to margin (scrolling chip rows). The theme's `control` slot reads `--fontSize`,
   `--lineHeight`, `--padding` and `--margin`; a table row's edited cell zeroes the last two */
[data-slot='input-wrapper'] {
  --field-h: 2.5rem;
  --field-px: 0.75rem;
  --fontSize: 1rem;
  --lineHeight: 1.625rem;
  --field-pt: calc((var(--field-h) - var(--lineHeight)) / 2);
  --field-pb: var(--field-pt);
  --padding: var(--field-pt) var(--field-px) var(--field-pb);
  --margin: 0;
}

/* (xs: the row control of tables and cells) */
[data-slot='input-wrapper'][data-size='xs'] {
  --field-h: 1.75rem;
  --field-px: 0.5rem;
  --fontSize: 0.8125rem;
  --lineHeight: 1.25rem;
}

[data-slot='input-wrapper'][data-size='sm'] {
  --field-h: 2rem;
  --fontSize: 0.875rem;
  --lineHeight: 1.5rem;
}

[data-slot='input-wrapper'][data-size='lg'] {
  --field-h: 3rem;
  --fontSize: 1.125rem;
  --lineHeight: 1.75rem;
}

/* Label inside: a taller box; with a label the value sits under it */
[data-slot='input-wrapper'][data-layout='label-inside'] {
  --field-h: 2.75rem;
}

/* (without a label an extra small one keeps the row control's line: the theme's min height makes the box 36 px) */
[data-slot='input-wrapper'][data-layout='label-inside'][data-size='xs'] {
  --field-h: 1.75rem;
}

[data-slot='input-wrapper'][data-layout='label-inside'][data-size='sm'] {
  --field-h: 2.5rem;
}

[data-slot='input-wrapper'][data-layout='label-inside'][data-size='lg'] {
  --field-h: 3.375rem;
}

[data-slot='input-wrapper'][data-layout='label-inside'][data-label] {
  --field-pt: 1rem;
  --field-pb: 0.125rem;
}

/* (an extra small field has no room for a label above its value: it takes the small field's 36 px) */
[data-slot='input-wrapper'][data-layout='label-inside'][data-label][data-size='xs'] {
  --field-h: 2.25rem;
  --field-px: 0.75rem;
  --field-pt: 0.875rem;
}

[data-slot='input-wrapper'][data-layout='label-inside'][data-label][data-size='sm'] {
  --field-pt: 0.875rem;
}

[data-slot='input-wrapper'][data-layout='label-inside'][data-label][data-size='lg'] {
  --field-pt: 1.25rem;
  --field-pb: 0.375rem;
}

[data-slot='input-wrapper'][data-prefer-margin] {
  --padding: 0 var(--field-px);
  --margin: var(--field-pt) 0 var(--field-pb);
}
</style>
