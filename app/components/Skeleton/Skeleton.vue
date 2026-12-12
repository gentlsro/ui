<script setup lang="ts">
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

  &[data-variant='wave']::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 0;
  }

  /* A soft fade of the bar itself: it dims but never disappears */
  &[data-variant='blink'] {
    animation: skeleton-fade var(--animation-speed) ease-in-out infinite alternate;
  }

  /*
   * One shine for every skeleton: the gradient is fixed to the viewport, so all bars show slices of the same sweep
   * and stay in step whatever their width. Inside a transformed ancestor it is fixed to that ancestor instead
   */
  &[data-variant='wave']::after {
    --skeleton-shine: light-dark(rgb(255 255 255 / 0.75), rgb(255 255 255 / 0.25));

    background: linear-gradient(100deg, transparent 40%, var(--skeleton-shine) 50%, transparent 60%) 0 0 / 100vw 100%
      fixed;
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
  to {
    background-position-x: 100vw;
  }
}

@keyframes skeleton-fade {
  to {
    opacity: 0.4;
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
