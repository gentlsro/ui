<script setup lang="ts">
// A VDOM component on purpose: ui-sdk's `usePrimitive` refuses a Vapor owner. It binds the slider's slots by hand
// (as gentl-solid's RangeInput does) rather than through `@ui-sdk/vue/slider`'s parts, so `id` and the other input
// attributes reach the first thumb's range input, where a `<label for>` and tests find them
import { decimalsOf, formatNumber, scrubTo } from '@ui-sdk/core/number'
import { slider } from '@ui-sdk/core/slider'
import type { NumberFormat, SliderOptions } from '@ui-sdk/core/slider'
import { usePrimitive } from '@ui-sdk/vue/primitive'

// Types
import type { IRangeInputMark, IRangeInputProps } from './types/range-input-props.type'

// Theme
import { rangeInputTheme } from './range-input.theme'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<IRangeInputProps>(), {
  ...getComponentProps('rangeInput'),
})

const emits = defineEmits<{
  (e: 'update:modelValue', value: number | number[]): void
  /** Once an interaction that changed the value ends: the pointer lifts, the key comes up */
  (e: 'commit', value: number | number[]): void
}>()

const attrs = useAttrs()
const { currentLocaleCode } = useLocale()

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('rangeInput', props)
})

function finite(value: unknown, fallback: number) {
  const n = typeof value === 'number' || (typeof value === 'string' && value.trim()) ? Number(value) : Number.NaN

  return Number.isFinite(n) ? n : fallback
}

// Range
const min = computed(() => finite(props.min, 0))
const max = computed(() => Math.max(min.value, finite(props.max, 100)))
const step = computed(() => Math.max(0, finite(props.step, 1)) || 1)
const midpoint = computed(() => min.value / 2 + max.value / 2)
const isInterval = computed(() => Array.isArray(props.modelValue))

// ui-sdk clamps a controlled value but snaps it only on interaction: keep the thumb, the submitted value and the
// range input on the same grid before the first move too
function snap(n: number) {
  return scrubTo(n, { min: min.value, max: max.value, step: step.value }).value
}

const value = computed<number | number[]>(() => {
  if (Array.isArray(props.modelValue)) {
    return props.modelValue.map(n => snap(finite(n, midpoint.value)))
  }

  return snap(finite(props.modelValue, midpoint.value))
})

const thumbs = computed(() => (Array.isArray(value.value) ? value.value : [value.value]))

// Formatting: the header, the bubble and mark labels read as the range input announces itself (ui-sdk's
// `displayOptions`: as many fraction digits as the step has, unless the format says otherwise)
function format(n: number) {
  const fmt: NumberFormat | undefined = props.format

  if (typeof fmt === 'function') {
    return fmt(n)
  }

  const options: Intl.NumberFormatOptions = { ...fmt }

  if (options.maximumFractionDigits === undefined && options.maximumSignificantDigits === undefined) {
    const own = new Intl.NumberFormat(currentLocaleCode.value, fmt).resolvedOptions().maximumFractionDigits ?? 0

    options.maximumFractionDigits = Math.max(
      options.minimumFractionDigits ?? 0,
      decimalsOf(step.value) + (options.style === 'percent' ? -2 : 0),
      own,
    )
  }

  return formatNumber(n, currentLocaleCode.value, options)
}

const valueText = computed(() => thumbs.value.map(format).join(' – '))

// Marks
const MAX_STEP_MARKS = 50

const marks = computed(() => {
  let list: IRangeInputMark[] = []

  if (props.marks === true) {
    const count = Math.floor((max.value - min.value) / step.value + 1e-9)

    if (count <= MAX_STEP_MARKS) {
      list = Array.from({ length: count + 1 }, (_, idx) => min.value + idx * step.value)
    }
  } else if (Array.isArray(props.marks)) {
    list = props.marks
  }

  const span = max.value - min.value || 1

  return list
    .map(mark => (typeof mark === 'number' ? { value: mark, label: undefined } : mark))
    .filter(mark => Number.isFinite(mark.value) && mark.value >= min.value && mark.value <= max.value)
    .map(mark => ({
      value: mark.value,
      label: mark.label ?? (props.markLabels ? format(mark.value) : undefined),
      percent: ((mark.value - min.value) / span) * 100,
    }))
})

const hasMarkLabels = computed(() => marks.value.some(mark => !!mark.label))

// Slider
function emitValue(next: number | number[], event: 'update:modelValue' | 'commit') {
  if (isInterval.value === Array.isArray(next)) {
    emits(event as any, next)
  }
}

const sdk = usePrimitive(slider, (): SliderOptions => ({
  orientation: props.orientation,
  min: min.value,
  max: max.value,
  step: step.value,
  largeStep: props.largeStep,
  minStepsBetweenThumbs: props.minStepsBetweenThumbs,
  value: value.value,
  disabled: !!props.disabled,
  readOnly: !!props.readonly,
  required: !!props.required,
  name: props.name,
  form: props.form,
  format: props.format,
  locale: currentLocaleCode.value,
  onValueChange: next => emitValue(next, 'update:modelValue'),
  onValueCommit: next => emitValue(next, 'commit'),
}))

// Attributes: `class` and `style` go to the root, the rest (`id`, `aria-*`, `data-testid`, listeners) to the first
// thumb's range input. An interval names its group with `aria-label` / `aria-labelledby` and each thumb with
// `thumbLabels`
const uid = useId()
const labelId = `${uid}-label`

// The first thumb's range input, which a single thumb's `<label for>` focuses
const inputId = computed(() => (attrs.id as string | undefined) || `${uid}-input`)

const rootAttrs = computed<Record<string, unknown>>(() => ({ class: attrs.class, style: attrs.style }))

const inputAttrs = computed(() => {
  const { class: _class, style: _style, ...rest } = attrs

  return rest
})

function thumbInputAttrs(index: number) {
  const rest = inputAttrs.value

  if (isInterval.value) {
    const { 'aria-label': _label, 'aria-labelledby': _labelledBy, id, ...others } = rest

    return {
      ...(index === 0 ? { ...others, id: id ?? inputId.value } : {}),
      'aria-label': props.thumbLabels?.[index],
      'aria-labelledby': props.thumbLabels?.[index] ? undefined : props.label ? labelId : undefined,
    }
  }

  return {
    ...rest,
    'id': inputId.value,
    'aria-labelledby': rest['aria-labelledby'] ?? (props.label && !rest['aria-label'] ? labelId : undefined),
  }
}

const groupAttrs = computed<Record<string, unknown>>(() => {
  if (!isInterval.value) {
    return {}
  }

  return {
    'aria-label': inputAttrs.value['aria-label'],
    'aria-labelledby': inputAttrs.value['aria-labelledby'] ?? (props.label ? labelId : undefined),
  }
})

// A thumb's part: its `id` keeps each thumb's bindings (and the index its listeners read) apart
function thumbPart(index: number) {
  return { index, id: String(index) }
}

const isValueShown = computed(() => props.showValue ?? !!props.label)

// Styles
const theme = computed(() => {
  return rangeInputTheme({
    size: props.size,
    labelledMarks: hasMarkLabels.value,
    bubble: props.bubble,
    editable: !props.disabled && !props.readonly,
    readonly: !!props.readonly,
    disabled: !!props.disabled,
  })
})

const ui = computed(() => {
  const own = mergedProps.value?.ui

  return {
    base: theme.value.base({ class: own?.base }),
    header: theme.value.header({ class: own?.header }),
    label: theme.value.label({ class: own?.label }),
    value: theme.value.value({ class: own?.value }),
    control: theme.value.control({ class: own?.control }),
    track: theme.value.track({ class: own?.track }),
    indicator: theme.value.indicator({ class: own?.indicator }),
    thumb: theme.value.thumb({ class: own?.thumb }),
    bubble: theme.value.bubble({ class: own?.bubble }),
    marks: theme.value.marks({ class: own?.marks }),
    mark: theme.value.mark({ class: own?.mark }),
    tick: theme.value.tick({ class: own?.tick }),
    markLabel: theme.value.markLabel({ class: own?.markLabel }),
  }
})

defineExpose({
  focus: (thumb = 0) => sdk.api.focus(thumb),
})
</script>

<template>
  <div
    v-bind="{ ...sdk.slot('root'), ...groupAttrs, ...rootAttrs }"
    data-slot="range-input"
    :data-size="size"
    :class="ui.base"
  >
    <div
      v-if="label || isValueShown"
      data-slot="header"
      :class="ui.header"
    >
      <!-- A single thumb's label focuses it on click (WebKit doesn't focus a range input through `for`); an interval's
           names the group -->
      <component
        :is="isInterval ? 'span' : 'label'"
        v-if="label"
        :id="labelId"
        :for="isInterval ? undefined : inputId"
        data-slot="label"
        :class="ui.label"
        @click="!isInterval && !disabled && sdk.api.focus(0)"
      >
        {{ label }}
      </component>

      <output
        v-if="isValueShown"
        data-slot="value"
        :class="ui.value"
      >
        {{ valueText }}
      </output>
    </div>

    <div
      v-bind="sdk.slot('control')"
      data-slot="control"
      :class="ui.control"
    >
      <div
        v-bind="sdk.slot('track')"
        data-slot="track"
        :class="ui.track"
      >
        <div
          v-bind="sdk.slot('indicator')"
          data-slot="indicator"
          :class="ui.indicator"
        />

        <div
          v-for="(thumbValue, index) in thumbs"
          :key="index"
          v-bind="sdk.slot('thumb', thumbPart(index))"
          data-slot="thumb"
          :class="ui.thumb"
        >
          <input v-bind="sdk.slot('thumb-input', thumbPart(index), thumbInputAttrs(index))">

          <span
            data-slot="bubble"
            :data-orientation="orientation"
            :class="ui.bubble"
            aria-hidden="true"
          >
            {{ format(thumbValue) }}
          </span>
        </div>
      </div>
    </div>

    <div
      v-if="marks.length"
      data-slot="marks"
      :data-orientation="orientation"
      :class="ui.marks"
      aria-hidden="true"
    >
      <span
        v-for="mark in marks"
        :key="mark.value"
        data-slot="mark"
        :style="{ left: `${mark.percent}%` }"
        :class="ui.mark"
      >
        <span
          data-slot="tick"
          :class="ui.tick"
        />
        <span
          v-if="mark.label"
          data-slot="mark-label"
          :class="ui.markLabel"
        >
          {{ mark.label }}
        </span>
      </span>
    </div>

    <input v-bind="sdk.slot('input')">
  </div>
</template>
