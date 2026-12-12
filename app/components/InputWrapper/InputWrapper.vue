<script setup lang="ts">
// Types
import type { IInputWrapperProps } from './types/input-wrapper-props.type'

// Functions
import { useInputValidationUtils } from '../Inputs/functions/useInputValidationUtils'

// Theme
import { cn } from '../../theme/tv'
import { inputWrapperTheme } from './input-wrapper.theme'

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
    required: isInputRequired.value,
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
    variant: props.variant,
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
    // (the border with the box's background, merged so a cell's `bg-transparent` replaces the box's `bg-surface`)
    frame: cn(theme.value.box({ class: own?.box }), theme.value.border({ class: own?.border })),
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

// Layout parts
const isLabelInside = computed(() => props.layout === 'label-inside')

// A regular field's label that can rest in the box (`stackLabel` false) starts after the prepend (CSS, so it rests in
// place in the server's render too) and floats back to the field's left edge by the prepend's width. Only then is the
// prepend measured (and observed, so resizing or hiding it stays correct); a stacked label spans the row from the
// field's edge without it
const isPrependMeasured = computed(() => props.layout === 'regular' && props.stackLabel === false && !!props.label)
const prependEl = useTemplateRef<HTMLDivElement>('prependEl')
const prependWidth = ref(0)
const isPrependWidthKnown = ref(false)
const isMounted = ref(false)
const isLabelTransitionReady = ref(false)
let transitionFrame = 0

function measurePrepend() {
  const element = prependEl.value
  if (!element || !isPrependMeasured.value) {
    return
  }

  const width = element.getBoundingClientRect().width
  if (isMounted.value && width === prependWidth.value) {
    return
  }

  // Only focus and value changes animate the label's offset, never a measurement
  isLabelTransitionReady.value = false
  prependWidth.value = width
  isPrependWidthKnown.value = true
  cancelAnimationFrame(transitionFrame)
  transitionFrame = requestAnimationFrame(() => {
    transitionFrame = requestAnimationFrame(() => {
      isLabelTransitionReady.value = true
    })
  })
}

// (slot updates can change the grid before ResizeObserver delivers in WebKit)
onUpdated(measurePrepend)
useResizeObserver(() => isPrependMeasured.value ? prependEl.value : undefined, measurePrepend)

onMounted(() => {
  measurePrepend()
  isMounted.value = true
})

onUnmounted(() => cancelAnimationFrame(transitionFrame))

defineExpose({ element: wrapperEl })
</script>

<template>
  <!-- `wrapper`, `wrapper--<size>`, `wrapper__body` and the layouts' `input-wrapper*` classes are hooks: they carry no
       style of their own. Focus handling reads `data-slot="control"` (the control, through `ariaProps`) and
       `data-focusable` (the parts a click focuses the control from) -->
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
    <!-- The same parts in every layout: `data-layout` on the root places them (the style below) -->
    <div
      data-slot="body"
      class="wrapper__body input-wrapper__body"
      :class="[ui.body, isLabelInside && ui.box]"
      :data-label="!!label || undefined"
      :data-resting-label="isPrependMeasured || undefined"
      :data-prepend-measured="(isPrependMeasured && isPrependWidthKnown) || undefined"
      :style="{
        '--prepend-width': isPrependMeasured ? `${prependWidth}px` : undefined,
        '--labelLeftTransitionDuration': isLabelTransitionReady ? '0.15s' : '0s',
      }"
    >
      <!-- Label -->
      <div
        v-if="label"
        data-slot="label-container"
        class="input-wrapper__label"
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
      </div>

      <!-- Border (the box's background too, except with the label inside, where the body carries it) -->
      <div
        data-slot="border"
        class="input-wrapper__border input-wrapper-border"
        :class="isLabelInside ? ui.border : ui.frame"
      />

      <!-- Prepend -->
      <div
        ref="prependEl"
        data-slot="prepend"
        class="input-wrapper__prepend"
        data-focusable
        :class="ui.prepend"
      >
        <slot name="prepend" />
      </div>

      <!-- Input -->
      <div
        data-slot="field"
        class="input-wrapper__input"
        data-focusable
        :class="ui.field"
      >
        <slot
          :input-class="ui.control"
          :aria-props
        />
      </div>

      <!-- Loading -->
      <div
        data-slot="loading"
        class="input-wrapper__loading"
        data-focusable
        :class="ui.loading"
      >
        <LoaderBlock
          v-if="loading"
          size="h-5 w-5"
          class="loading"
        />
      </div>

      <!-- Append -->
      <div
        data-slot="append"
        class="input-wrapper__append"
        data-focusable
        :class="ui.append"
      >
        <slot name="append" />
      </div>

      <!-- Background filler: hides a scrolled value behind a label inside -->
      <div
        v-if="isLabelInside && label"
        class="input-wrapper__filler"
      />

      <!-- Hint & errors -->
      <div
        data-slot="below"
        class="input-wrapper__below"
      >
        <slot
          v-if="hint || $slots.hint"
          name="hint"
        >
          <InputHintContainer
            v-if="hint"
            :id="hintId"
            :hint
            :class="ui.hint"
          />
        </slot>

        <InputErrorContainer
          v-if="errorVisible && issues?.length"
          :id="errorId"
          :error-takes-space="isErrorTakingSpace"
          :errors="issues"
          :class="ui.error"
        />
      </div>
    </div>

    <!-- Marker -->
    <Tooltip v-if="marker">
      <template #trigger="{ props: triggerProps }">
        <div
          data-slot="marker"
          :class="ui.marker"
          v-bind="triggerProps"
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
  --field-h: 2.25rem;
  --field-px: 0.6875rem;
  --fontSize: 0.875rem;
  --lineHeight: 1.375rem;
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
  --fontSize: 0.8125rem;
  --lineHeight: 1.25rem;
}

[data-slot='input-wrapper'][data-size='lg'] {
  --field-h: 2.75rem;
  --fontSize: 0.9375rem;
  --lineHeight: 1.5rem;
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

/* `margin` sits outside `min-height`; subtract the moved padding so total height stays `--field-h`. */
[data-slot='input-wrapper'][data-prefer-margin] [data-slot='control'] {
  min-height: calc(var(--field-h) - var(--field-pt) - var(--field-pb));
}
</style>

<style scoped>
/* The parts on one grid, placed by the root's `data-layout`: prepend, input, loading and append on the box's row,
   the hint and errors below it, the label above (regular), over the value (label-inside) or beside the box from
   medium screens (inline). The border spans the box's row in every layout */
.input-wrapper__body {
  display: grid;
  align-items: center;
  grid-template-columns: auto 1fr auto auto;
}

.input-wrapper__border {
  grid-column: prepend-start / append-end;
  grid-row: input;
}

.input-wrapper__prepend {
  grid-area: prepend;
}

.input-wrapper__input {
  grid-area: input;
}

.input-wrapper__loading {
  grid-area: loading;
}

.input-wrapper__append {
  grid-area: append;
}

.input-wrapper__below {
  position: relative;
  display: flex;
  flex-direction: column;
  grid-area: below;
  padding-inline: 0.25rem;
}

/* Regular: the label on a 16 px row above the box, from the field's edge; it spans the box too, as it rests over the
   value (after the prepend: InputLabel's offset) */
[data-layout='regular'] > .input-wrapper__body {
  grid-template-areas:
    'prepend input loading append'
    '.       below below   below';
  grid-template-rows: 1fr auto;
}

[data-layout='regular'] > .input-wrapper__body[data-label] {
  grid-template-areas:
    '.       label label   label'
    'prepend input loading append'
    '.       below below   below';
  grid-template-rows: 16px auto 1fr;
}

/* (only the label itself takes pointer events: the rest of the area lets a press through to the prepend and the box) */
[data-layout='regular'] > .input-wrapper__body > .input-wrapper__label {
  position: relative;
  align-self: start;
  grid-column: 1 / -1;
  grid-row: label-start / input-end;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

/* A label that can rest in the box starts after the prepend, where it rests (the server's render included); floating,
   it moves back by the measured prepend width (InputLabel). Until the prepend is measured (before hydration), a
   floating one, or one floated by the focus, spans the row from the field's edge instead */
[data-layout='regular'] > .input-wrapper__body[data-resting-label] > .input-wrapper__label {
  grid-column: input-start / -1;
}

[data-layout='regular']
  > .input-wrapper__body[data-resting-label]:not([data-prepend-measured])
  > .input-wrapper__label:has(> [data-floating]),
[data-layout='regular']
  > .input-wrapper__body[data-resting-label]:not([data-prepend-measured]):focus-within
  > .input-wrapper__label {
  grid-column: 1 / -1;
}

[data-layout='regular'] > .input-wrapper__body > .input-wrapper__label > :deep(*) {
  pointer-events: auto;
}

/* Label inside: the label over the value's column, the box two rows tall (the label's and the value's) */
[data-layout='label-inside'] > .input-wrapper__body {
  grid-template-areas:
    'prepend input loading append'
    'prepend input loading append'
    '.       below below   below';
  grid-template-rows: 18px 1fr auto;
}

[data-layout='label-inside']:is([data-size='xs'], [data-size='sm']) > .input-wrapper__body {
  grid-template-rows: 16px 1fr auto;
}

/* (the label lets a tap through to the input; its hint takes pointer events of its own, InputLabel) */
[data-layout='label-inside'] > .input-wrapper__body > .input-wrapper__label {
  position: relative;
  z-index: 2;
  order: 2;
  grid-area: input;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

[data-layout='label-inside'] > .input-wrapper__body > .input-wrapper__border {
  position: relative;
  z-index: 2;
}

[data-layout='label-inside'] > .input-wrapper__body > .input-wrapper__below {
  padding-inline: 0.75rem;
}

.input-wrapper__filler {
  position: absolute;
  z-index: 1;
  top: 1px;
  right: 0;
  left: 0;
  order: 1;
  grid-column: input;
  grid-row: 1 / 2;
  width: 100%;
  height: calc(100% - 1px);
  pointer-events: none;
  border-top-left-radius: var(--input-radius);
  border-top-right-radius: var(--input-radius);
  background-color: inherit;
}

/* With a label above the value, a prepend and the append's text (a unit, a suffix: a span or a labelled button, in the
   append or its wrapper) sit on the value's line, half the label's offset below the middle; icons (clear, step, a
   dropdown or picker icon) and buttons stay in the middle of the field */
[data-layout='label-inside'] > .input-wrapper__body[data-label] {
  --valueLineOffset: 7px;
}

[data-layout='label-inside']:is([data-size='xs'], [data-size='sm']) > .input-wrapper__body[data-label] {
  --valueLineOffset: 6px;
}

[data-layout='label-inside'] > .input-wrapper__body[data-label] > .input-wrapper__prepend,
[data-layout='label-inside']
  > .input-wrapper__body[data-label]
  > .input-wrapper__append
  :deep(> :is(span, .btn.has-label)),
[data-layout='label-inside']
  > .input-wrapper__body[data-label]
  > .input-wrapper__append
  :deep(> div > :is(span, .btn.has-label)) {
  transform: translateY(var(--valueLineOffset));
}

/* Inline: the label above the box on phones, beside it (as tall as the box at least) from medium screens; the errors
   above the hint */
[data-layout='inline'] > .input-wrapper__body {
  grid-template-areas:
    'label   label label   label'
    'prepend input loading append'
    'below   below below   below';
}

[data-layout='inline'] > .input-wrapper__body > .input-wrapper__label {
  grid-area: label;
}

[data-layout='inline'] > .input-wrapper__body > .input-wrapper__below {
  flex-direction: column-reverse;
  line-height: 1;
}

@media (min-width: 768px) {
  /* (a label taller than the box spans the row below too, which takes the extra height, so the box keeps its own) */
  [data-layout='inline'] > .input-wrapper__body {
    grid-template-areas:
      'label prepend input loading append'
      'label below   below below   below';
    grid-template-columns: auto auto 1fr auto auto;
    grid-template-rows: auto minmax(0, 1fr);
  }

  [data-layout='inline'] > .input-wrapper__body > .input-wrapper__label {
    display: flex;
    align-self: start;
    align-items: center;
    overflow: hidden;
    min-height: var(--field-h);
    margin-right: 0.5rem;
  }

  [data-layout='inline'] > .input-wrapper__body > .input-wrapper__below {
    align-self: start;
  }
}
</style>
