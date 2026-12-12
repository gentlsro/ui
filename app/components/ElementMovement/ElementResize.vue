<script setup lang="ts">
import type { NonUndefined } from 'utility-types'
import { useElementMovement } from './composables/useElementMovement'

// Types
import type { IElementMovementProps, IElementResizeHandle } from './types/element-movement-props.type'

const props = withDefaults(defineProps<IElementMovementProps>(), {
  // Boolean props cast an absent value to false; keep the documented default
  // while still letting the app config turn it off.
  constrainToPage: true,
  ...getComponentProps('elementMovement'),
})

const DEFAULT_HANDLES: IElementResizeHandle[] = ['nw', 'n', 'ne', 'w', 'e', 'sw', 's', 'se']

// Template
const dimensions = defineModel<NonUndefined<IElementMovementProps['dimensions']>>(
  'dimensions',
  { default: () => ({ x: 0, y: 0, w: 0, h: 0 }) },
)
const resizeHandlesEl = useTemplateRef<HTMLDivElement>('resizeHandlesEl')

useElementMovement({
  resizeHandles: resizeHandlesEl,
  dimensions,
  referenceEl: resizeHandlesEl,
  constrainToPage: () => props.constrainToPage,
  limits: () => props.limits,
})

function hasHandle(handle: IElementResizeHandle) {
  return (props.handles ?? DEFAULT_HANDLES).includes(handle)
}
</script>

<template>
  <div
    ref="resizeHandlesEl"
    class="resize-handles"
  >
    <!-- Top -->
    <span class="resize-handles__top">
      <div
        v-if="hasHandle('nw')"
        class="resize-handles__top-left handle handle--corner cursor-nw-resize rounded-br-sm"
        data-resize-corner="nw"
      />
      <div
        v-if="hasHandle('n')"
        class="resize-handles__top-center grow handle cursor-n-resize rounded-b-sm"
        data-resize-corner="n"
      />
      <div
        v-if="hasHandle('ne')"
        class="resize-handles__top-right handle handle--corner cursor-ne-resize rounded-bl-sm"
        data-resize-corner="ne"
      />
    </span>

    <!-- Middle - Vertical -->
    <span class="resize-handles__middle">
      <div
        v-if="hasHandle('w')"
        class="resize-handles__middle-left !h-full handle cursor-w-resize rounded-r-sm"
        data-resize-corner="w"
      />
      <div
        v-if="hasHandle('e')"
        class="resize-handles__middle-right ml-auto !h-full handle cursor-e-resize rounded-l-sm"
        data-resize-corner="e"
      />
    </span>

    <!-- Bottom -->
    <span class="resize-handles__bottom">
      <div
        v-if="hasHandle('sw')"
        class="resize-handles__bottom-left handle handle--corner cursor-sw-resize rounded-tr-sm"
        data-resize-corner="sw"
      />
      <div
        v-if="hasHandle('s')"
        class="resize-handles__bottom-center grow handle cursor-s-resize rounded-t-sm"
        data-resize-corner="s"
      />
      <div
        v-if="hasHandle('se')"
        class="resize-handles__bottom-right handle handle--corner cursor-se-resize rounded-tl-sm"
        data-resize-corner="se"
      />
    </span>
  </div>
</template>

<style scoped lang="scss">
.resize-handles {
  position: absolute;
  inset: 0;
  z-index: 1;
  background-color: transparent;
  pointer-events: none;

  &__top,
  &__bottom,
  &__middle {
    position: absolute;
    left: 0;
    right: 0;
    display: flex;
    justify-content: space-between;
    background-color: transparent;
    pointer-events: none;
  }

  &__top {
    top: 0;
    align-items: flex-start;
  }

  &__bottom {
    bottom: 0;
    align-items: flex-end;
  }

  &__middle {
    top: 0.25rem;
    bottom: 0.25rem;
  }

  /* A lone right-hand handle would otherwise start the justify-between row */
  &__top-right,
  &__middle-right,
  &__bottom-right {
    margin-left: auto;
  }
}

.handle {
  width: 0.25rem;
  height: 0.25rem;
  min-width: 0.25rem;
  min-height: 0.25rem;
  pointer-events: auto;
  touch-action: none;

  &:hover {
    background-color: color-mix(in oklab, var(--color-primary) 50%, transparent);
  }
}

/* Keep edge strips narrow and give the corners a larger target inside the panel. */
.handle--corner {
  position: relative;
  z-index: 1;
  width: 1.25rem;
  height: 1.25rem;
  flex-shrink: 0;
}
</style>
