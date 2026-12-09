<script setup lang="ts" vapor>
type IProps = {
  /**
   * The side the drawer sits on ~ the resizer hugs the opposite (inner) edge
   *
   * @default 'right'
   */
  side?: 'left' | 'right'

  /**
   * Whether the drawer is currently being resized
   */
  isResizing?: boolean
}

const props = withDefaults(defineProps<IProps>(), {
  side: 'right',
})
</script>

<template>
  <div
    class="drawer-resizer"
    :class="[
      `drawer-resizer--${props.side}`,
      { 'is-resizing': props.isResizing },
    ]"
    role="separator"
    aria-orientation="vertical"
  />
</template>

<style lang="scss" scoped>
.drawer-resizer {
  position: absolute;
  inset-block: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 0.75rem;
  color: var(--color-primary);
  cursor: col-resize;
  touch-action: none;
  user-select: none;
  pointer-events: auto;

  // The resizer straddles the inner edge of the drawer (the opposite one)
  &--left {
    right: -6px;
  }

  &--right {
    left: -6px;
  }

  // A finger needs a wider strip to hit than a mouse
  @media (pointer: coarse) {
    width: 1.5rem;

    &--left {
      right: -12px;
    }

    &--right {
      left: -12px;
    }
  }

  &::before,
  &::after {
    content: '';
    pointer-events: none;
  }

  &::before {
    position: absolute;
    inset-block: 2.5rem;
    left: 50%;
    width: 2px;
    translate: -50% 0;
    border-radius: calc(infinity * 1px);
    opacity: 0;
    transition-property: opacity;
    transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
    transition-duration: 200ms;
    background: linear-gradient(to bottom, transparent, currentColor 18%, currentColor 82%, transparent);
  }

  &::after {
    position: relative;
    width: 0.25rem;
    height: 2rem;
    border-radius: calc(infinity * 1px);
    background-color: color-mix(in oklab, oklch(70.4% 0.04 256.788) 45%, transparent);
    transition-property: all;
    transition-timing-function: cubic-bezier(0, 0, 0.2, 1);
    transition-duration: 150ms;
  }

  &:hover::before,
  &:active::before {
    opacity: 0.4;
  }

  &:hover::after {
    height: 2.5rem;
    background-color: var(--color-primary);
  }

  &:active::after {
    height: 2.75rem;
    background-color: var(--color-primary);
  }

  &.is-resizing::before {
    opacity: 0.5;
  }

  &.is-resizing::after {
    height: 2.75rem;
    background-color: var(--color-primary);
  }
}

.dark .drawer-resizer::after {
  background-color: rgb(255 255 255 / 0.25);
}

.dark .drawer-resizer:is(:hover, :active, .is-resizing)::after {
  background-color: var(--color-primary);
}
</style>
