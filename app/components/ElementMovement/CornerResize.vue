<!-- eslint-disable antfu/consistent-list-newline -->
<script setup lang="ts" vapor>
// Types
import type { Corner } from './types/corner.type'
import type { ICornerResizeProps } from './types/corner-resize-props.type'

// Composables
import { useCornerAdjustment } from './composables/useCornerAdjustment'

const props = defineProps<ICornerResizeProps>()

// Template
const corners = defineModel<ICornerResizeProps['modelValue']>({
  default: () => ({
    // Top
    nw: 0, n: 0, ne: 0,

    // Middle
    w: 0, e: 0,

    // Bottom
    sw: 0, s: 0, se: 0,
  }),
})

const resizeHandlesEl = useTemplateRef<HTMLDivElement>('resizeHandlesEl')

useCornerAdjustment({
  corners,
  handles: resizeHandlesEl,
  limits: () => props.limits,
  step: () => props.step,
  inverted: () => props.inverted,
})

// Helper to check if a corner exists in the model
function hasCorner(corner: Corner): boolean {
  return corner in (corners.value || {})
}
</script>

<template>
  <div
    ref="resizeHandlesEl"
    class="resize-handles"
  >
    <!-- Top -->
    <span
      v-if="hasCorner('nw') || hasCorner('n') || hasCorner('ne')"
      class="resize-handles__top"
    >
      <div
        v-if="hasCorner('nw')"
        class="resize-handles__top-left handle cursor-nw-resize"
        data-adjust-corner="nw"
      />
      <div
        v-if="hasCorner('n')"
        class="resize-handles__top-center grow handle cursor-n-resize"
        data-adjust-corner="n"
      />
      <div
        v-if="hasCorner('ne')"
        class="resize-handles__top-right handle cursor-ne-resize"
        data-adjust-corner="ne"
      />
    </span>

    <!-- Middle - Vertical -->
    <span
      v-if="hasCorner('w') || hasCorner('e')"
      class="resize-handles__middle"
    >
      <div
        v-if="hasCorner('w')"
        class="resize-handles__middle-left !h-full handle cursor-w-resize"
        data-adjust-corner="w"
      />
      <div
        v-if="hasCorner('e')"
        class="resize-handles__middle-right !h-full handle cursor-e-resize"
        data-adjust-corner="e"
      />
    </span>

    <!-- Bottom -->
    <span
      v-if="hasCorner('sw') || hasCorner('s') || hasCorner('se')"
      class="resize-handles__bottom"
    >
      <div
        v-if="hasCorner('sw')"
        class="resize-handles__bottom-left handle cursor-sw-resize"
        data-adjust-corner="sw"
      />
      <div
        v-if="hasCorner('s')"
        class="resize-handles__bottom-center grow handle cursor-s-resize"
        data-adjust-corner="s"
      />
      <div
        v-if="hasCorner('se')"
        class="resize-handles__bottom-right handle cursor-se-resize"
        data-adjust-corner="se"
      />
    </span>
  </div>
</template>

<style scoped lang="scss">
.resize-handles {
  @apply absolute pointer-events-none bg-transparent inset-0 z-2;

  &__top,
  &__bottom,
  &__middle {
    @apply absolute pointer-events-none bg-transparent
      flex justify-between left-0 right-0;
  }

  &__top {
    @apply top-0 items-center;
  }

  &__bottom {
    @apply bottom-0 items-center;
  }

  &__middle {
    @apply top-3 bottom-3;
  }

  /* A lone right-hand handle would otherwise start the justify-between row */
  &__top-right,
  &__middle-right,
  &__bottom-right {
    @apply ml-auto;
  }
}

.handle {
  @apply w-3 h-3 pointer-events-auto touch-none;

  &:hover {
    @apply bg-primary/50;
  }
}
</style>
