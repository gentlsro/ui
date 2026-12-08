<script setup lang="ts" vapor>
// Types
import type { ILoaderVariantProps } from './types/loader-props.type'

// Theme
import { useLoaderTheme } from './loader.theme'

const props = withDefaults(defineProps<ILoaderVariantProps>(), {
  size: 'md',
})

const { ui, style } = useLoaderTheme('inline', props)
</script>

<template>
  <svg
    viewBox="0 0 100 100"
    aria-hidden="true"
    data-slot="loader"
    data-variant="inline"
    data-cy="loader"
    :class="ui.base"
    :style="style"
  >
    <circle
      data-slot="indicator"
      :class="ui.indicator"
      cx="0"
      cy="50"
      r="14"
    >
      <animate
        attributeName="opacity"
        dur="1s"
        values="0;1;0"
        repeatCount="indefinite"
        begin="0.1"
      />
    </circle>

    <circle
      data-slot="indicator"
      :class="ui.indicator"
      cx="50"
      cy="50"
      r="14"
    >
      <animate
        attributeName="opacity"
        dur="1s"
        values="0;1;0"
        repeatCount="indefinite"
        begin="0.2"
      />
    </circle>

    <circle
      data-slot="indicator"
      :class="ui.indicator"
      cx="100"
      cy="50"
      r="14"
    >
      <animate
        attributeName="opacity"
        dur="1s"
        values="0;1;0"
        repeatCount="indefinite"
        begin="0.3"
      />
    </circle>
  </svg>
</template>
