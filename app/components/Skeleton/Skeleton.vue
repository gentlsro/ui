<script setup lang="ts" vapor>
// Types
import type { ISkeletonProps } from './types/skeleton-props.type'

// Theme
import { skeletonTheme } from './skeleton.theme'

const props = withDefaults(defineProps<ISkeletonProps>(), {
  ...getComponentProps('skeleton'),
})

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('skeleton', props)
})

// Styles
const ui = computed(() => {
  const theme = skeletonTheme({ variant: props.variant })

  return {
    base: theme.base({ class: mergedProps.value?.ui?.base }),
  }
})
</script>

<template>
  <div
    aria-hidden="true"
    data-slot="skeleton"
    :data-variant="variant"
    :class="ui.base"
    :style="{ '--animation-speed': `${animationSpeed}ms` }"
  />
</template>

<style scoped>
[data-slot='skeleton'] {
  &::before {
    content: '\00a0';
  }

  &[data-variant='pulse'] {
    animation: skeleton-pulse var(--animation-speed) ease-in-out infinite;
  }

  &[data-variant='wave']::after,
  &[data-variant='blink']::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 0;
  }

  &[data-variant='blink']::after {
    opacity: 0;
    background-color: light-dark(rgb(255 255 255 / 0.7), rgb(255 255 255 / 0.2));
    animation: skeleton-fade var(--animation-speed) ease-in-out infinite alternate;
  }

  &[data-variant='wave']::after {
    --skeleton-shine: light-dark(rgb(255 255 255 / 0.75), rgb(255 255 255 / 0.25));

    transform: translateX(-100%);
    background: linear-gradient(90deg, transparent, var(--skeleton-shine), transparent);
    animation: skeleton-wave var(--animation-speed) linear infinite;
  }

  @media (prefers-reduced-motion: reduce) {
    &,
    &::after {
      animation: none !important;
    }
  }
}

@keyframes skeleton-wave {
  0% {
    transform: translateX(-100%);
  }

  100% {
    transform: translateX(100%);
  }
}

@keyframes skeleton-fade {
  0% {
    opacity: 0;
  }

  50% {
    opacity: 0.4;
  }

  100% {
    opacity: 1;
  }
}

@keyframes skeleton-pulse {
  0% {
    opacity: 1;
    transform: scale(1);
  }

  50% {
    opacity: 0.5;
    transform: scale(0.85);
  }

  100% {
    opacity: 1;
    transform: scale(1);
  }
}
</style>
