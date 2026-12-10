<script setup lang="ts" vapor>
// Types
import type { IProgressBarProps } from './types/progress-bar-props.type'

// Theme
import { progressBarTheme } from './progress-bar.theme'

const props = withDefaults(defineProps<IProgressBarProps>(), {
  ...getComponentProps('progressBar'),
})

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('progressBar', props)
})

// Layout
const value = computed(() => {
  const progress = Number(props.progress ?? 0)

  return Number.isFinite(progress) ? Math.min(100, Math.max(0, progress)) : 0
})

const label = computed(() => {
  if (props.label === false) {
    return undefined
  }

  return typeof props.label === 'function' ? props.label(props.progress) : props.label
})

const clipInsetRight = computed(() => `${100 - value.value}%`)

// Styles
const ui = computed(() => {
  const own = mergedProps.value?.ui
  const theme = progressBarTheme({ color: props.color ?? 'primary' })

  return {
    base: theme.base({ class: own?.base }),
    track: theme.track({ class: own?.track }),
    bar: theme.bar({ class: own?.bar }),
    label: theme.label({ class: own?.label }),
    labelFill: theme.labelFill({ class: [own?.label, own?.labelFill] }),
  }
})
</script>

<template>
  <div
    role="progressbar"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-valuenow="value"
    :aria-valuetext="label || undefined"
    data-slot="progress-bar"
    :data-state="value >= 100 ? 'complete' : 'progressing'"
    :class="ui.base"
    :style="{ '--progress': value }"
  >
    <div
      data-slot="track"
      :class="ui.track"
    />
    <div
      data-slot="bar"
      :class="ui.bar"
      :style="{ width: `calc(var(--progress) * 1%)` }"
    />

    <span
      v-if="props.label !== false"
      data-slot="label"
      :class="ui.label"
    >
      {{ label }}
    </span>
    <span
      v-if="props.label !== false"
      data-slot="label-fill"
      aria-hidden="true"
      :class="ui.labelFill"
      :style="{ clipPath: `inset(0 ${clipInsetRight} 0 0)` }"
    >
      {{ label }}
    </span>
  </div>
</template>
