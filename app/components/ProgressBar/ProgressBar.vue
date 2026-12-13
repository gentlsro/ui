<script setup lang="ts">
// Types
import type { IProgressBarProps } from './types/progress-bar-props.type'

// Functions
import {
  formatProgressBarPercent,
  getProgressBarSegmentFills,
  resolveProgressBarColor,
  resolveProgressBarValues,
} from './functions/progress-bar-values'

// Theme
import { progressBarTheme } from './progress-bar.theme'

const props = withDefaults(defineProps<IProgressBarProps>(), {
  ...getComponentProps('progressBar'),
})

const captionId = useId()
const { currentLocaleCode } = useLocale()

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('progressBar', props)
})

// Values
const values = computed(() => {
  return resolveProgressBarValues({
    progress: props.progress,
    min: props.min,
    max: props.max,
    buffer: props.buffer,
    indeterminate: props.indeterminate,
  })
})

const percentText = computed(() => {
  const { percent } = values.value

  return isNil(percent) ? undefined : formatProgressBarPercent(percent, currentLocaleCode.value)
})

/** The visible value text, also the `aria-valuetext`; undefined when none is shown */
const label = computed(() => {
  const { label: own } = props

  if (typeof own === 'function') {
    const { status: _status, bufferPercent: _bufferPercent, ...details } = values.value

    // `progress` keeps its pre-3.0 contract: a number or undefined, never the indeterminate `null`
    return own(details.indeterminate ? undefined : (props.progress ?? undefined), details)
  }

  if (own === true) {
    return percentText.value
  }

  return typeof own === 'string' ? own : undefined
})

/** Each segment's progress and buffer fill, from 0 to 100; undefined for one continuous track */
const segmentFills = computed(() => {
  const count = Math.min(100, Math.floor(Number(props.segments) || 0))
  const { indeterminate, percent, bufferPercent } = values.value

  if (count < 2 || indeterminate) {
    return undefined
  }

  const buffers = isNil(bufferPercent) ? undefined : getProgressBarSegmentFills(bufferPercent, count)

  return getProgressBarSegmentFills(percent, count).map((fill, index) => {
    return { fill, buffer: buffers?.[index] }
  })
})

const size = computed(() => props.size ?? 'lg')

// An inside label needs a bar tall enough to hold it and one continuous fill to split its colour at
const labelPosition = computed(() => {
  if (isNil(label.value) || label.value === '') {
    return undefined
  }

  const fitsInside = (size.value === 'md' || size.value === 'lg')
    && !segmentFills.value
    && !values.value.indeterminate

  if (!props.labelPosition) {
    return fitsInside ? 'inside' : 'top'
  }

  return props.labelPosition === 'inside' && !fitsInside ? 'top' : props.labelPosition
})

const color = computed(() => {
  return resolveProgressBarColor(props.color ?? 'primary', {
    value: values.value.value,
    thresholds: props.thresholds,
  })
})

const barWidth = computed(() => {
  const { percent } = values.value

  return isNil(percent) ? undefined : `${percent}%`
})

const clipInsetRight = computed(() => `${100 - (values.value.percent ?? 0)}%`)

// Styles
const ui = computed(() => {
  const own = mergedProps.value?.ui
  const theme = progressBarTheme({
    color: color.value,
    size: size.value,
    segmented: !!segmentFills.value,
    end: labelPosition.value === 'end',
  })

  return {
    base: theme.base({ class: own?.base }),
    header: theme.header({ class: own?.header }),
    caption: theme.caption({ class: own?.caption }),
    value: theme.value({ class: own?.value }),
    track: theme.track({ class: own?.track }),
    segment: theme.segment({ class: own?.segment }),
    buffer: theme.buffer({ class: own?.buffer }),
    bar: theme.bar({ class: own?.bar }),
    label: theme.label({ class: own?.label }),
    labelFill: theme.labelFill({ class: [own?.label, own?.labelFill] }),
  }
})
</script>

<template>
  <div
    role="progressbar"
    :aria-valuemin="values.min"
    :aria-valuemax="values.max"
    :aria-valuenow="values.value ?? undefined"
    :aria-valuetext="values.indeterminate ? label || undefined : label || percentText"
    :aria-labelledby="caption ? captionId : undefined"
    data-slot="progress-bar"
    :data-state="values.status"
    :data-size="size"
    :class="ui.base"
    :style="{ '--progress': values.percent ?? undefined }"
  >
    <div
      v-if="caption || labelPosition === 'top'"
      data-slot="header"
      :class="ui.header"
    >
      <span
        v-if="caption"
        :id="captionId"
        data-slot="caption"
        :class="ui.caption"
      >
        {{ caption }}
      </span>

      <span
        v-if="labelPosition === 'top'"
        data-slot="value"
        aria-hidden="true"
        :class="ui.value"
      >
        {{ label }}
      </span>
    </div>

    <div
      data-slot="track"
      :class="ui.track"
    >
      <template v-if="segmentFills">
        <div
          v-for="({ fill, buffer: segmentBuffer }, index) in segmentFills"
          :key="index"
          data-slot="segment"
          :data-state="fill >= 100 ? 'complete' : fill > 0 ? 'progressing' : 'pending'"
          :class="ui.segment"
        >
          <div
            v-if="segmentBuffer"
            data-slot="buffer"
            :class="ui.buffer"
            :style="{ width: `${segmentBuffer}%` }"
          />
          <div
            data-slot="bar"
            :data-striped="striped || undefined"
            :class="ui.bar"
            :style="{ width: `${fill}%` }"
          />
        </div>
      </template>

      <template v-else>
        <div
          v-if="!isNil(values.bufferPercent)"
          data-slot="buffer"
          :class="ui.buffer"
          :style="{ width: `${values.bufferPercent}%` }"
        />
        <div
          data-slot="bar"
          :data-striped="striped || undefined"
          :class="ui.bar"
          :style="{ width: barWidth }"
        />

        <template v-if="labelPosition === 'inside'">
          <span
            data-slot="label"
            aria-hidden="true"
            :class="ui.label"
          >
            {{ label }}
          </span>
          <span
            data-slot="label-fill"
            aria-hidden="true"
            :class="ui.labelFill"
            :style="{ clipPath: `inset(0 ${clipInsetRight} 0 0)` }"
          >
            {{ label }}
          </span>
        </template>
      </template>
    </div>

    <span
      v-if="labelPosition === 'end'"
      data-slot="value"
      aria-hidden="true"
      :class="ui.value"
    >
      {{ label }}
    </span>
  </div>
</template>

<style scoped>
/* Diagonal stripes in the contrast colour, over whichever fill colour the theme set */
[data-slot='bar'][data-striped] {
  background-image: linear-gradient(
    45deg,
    var(--progress-stripe) 25%,
    transparent 25% 50%,
    var(--progress-stripe) 50% 75%,
    transparent 75%
  );
  background-size: 1rem 1rem;

  --progress-stripe: color-mix(in oklab, var(--color-on-primary-ink) 22%, transparent);
}

[data-slot='bar'][data-striped='animated'] {
  animation: progress-stripes 0.8s linear infinite;
}

/* A sweep across the track: a 40% wide fill entering from the start and leaving past the end */
[data-state='indeterminate'] > [data-slot='track'] > [data-slot='bar'] {
  width: 40%;
  animation: progress-sweep 1.4s cubic-bezier(0.65, 0, 0.35, 1) infinite;
}

@media (prefers-reduced-motion: reduce) {
  [data-slot='bar'][data-striped='animated'] {
    animation: none;
  }

  /* Without the sweep, the whole track fades softly so the bar still reads as busy */
  [data-state='indeterminate'] > [data-slot='track'] > [data-slot='bar'] {
    width: 100%;
    animation: progress-fade 1.6s ease-in-out infinite alternate;
  }
}

@keyframes progress-stripes {
  to {
    background-position-x: 1rem;
  }
}

@keyframes progress-sweep {
  from {
    transform: translateX(-100%);
  }

  to {
    transform: translateX(250%);
  }
}

@keyframes progress-fade {
  from {
    opacity: 0.85;
  }

  to {
    opacity: 0.3;
  }
}
</style>
