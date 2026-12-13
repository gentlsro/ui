<script setup lang="ts">
// Types
import type { IHorizontalScrollerProps } from './types/scroller-props.type'

// Functions
import { useScrollerScroll } from './composables/useScrollerScroll'

// Constants
import { SCROLLER_DEFAULT_PROPS } from './constants/scroller-default-props.constant'

import './styles/scroll-fade.css'

const props = withDefaults(defineProps<IHorizontalScrollerProps>(), {
  ...getComponentProps('horizontalScroller'),
})

const emits = defineEmits<{
  (e: 'resized'): void
  (e: 'scrolled', x: number): void
}>()

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('horizontalScroller', props)
})

// Layout
const sourceX = defineModel<number>('scrollPosition', { default: 0 })

const {
  x,
  scrollEl,
  arrivedState,
  isOverflown,
  measure,
  handleWheel,
  handleScrollViaBtn,
  handleKeyboardClick,
} = useScrollerScroll(position => emits('scrolled', position), 'x')

syncRef(sourceX, x, { direction: 'both', immediate: false })

useEventListener(scrollEl, 'wheel', ev => {
  if (!props.noWheelScroll) {
    handleWheel(ev)
  }
}, { passive: false })

onMounted(() => {
  x.value = sourceX.value
})

const resizeTask = useRafTask(() => {
  emits('resized')
  measure()
})
useResizeObserver(scrollEl, resizeTask.schedule)

// Styles - container
const containerClass = computed(() => {
  return mergedProps.value?.ui?.containerClass?.({
    defaults: SCROLLER_DEFAULT_PROPS.ui.horizontalContainerClass(),
  })
})

const containerStyle = computed(() => {
  return mergedProps.value?.ui?.containerStyle?.()
})

// Styles - content
const contentClass = computed(() => {
  return mergedProps.value?.ui?.contentClass?.({
    defaults: SCROLLER_DEFAULT_PROPS.ui.contentClass(),
  })
})

const contentStyle = computed(() => {
  return mergedProps.value?.ui?.contentStyle?.()
})

// Styles - arrow
const arrowClass = computed(() => {
  return mergedProps.value?.ui?.arrowClass?.({
    defaults: SCROLLER_DEFAULT_PROPS.ui.arrowClass(),
  })
})

const arrowStyle = computed(() => {
  return mergedProps.value?.ui?.arrowStyle?.()
})

defineExpose({
  element: scrollEl,
  scroll: (left: number, diff?: boolean) => {
    if (diff) {
      x.value = x.value + left
    } else {
      x.value = left
    }
  },
  getScrollDimensions: () => ({
    width: scrollEl.value?.scrollWidth || 0,
    height: scrollEl.value?.scrollHeight || 0,
  }),
  measure,
})
</script>

<template>
  <div
    class="scroller-horizontal"
    :class="[
      `arrows--${arrows}`,
      {
        'is-overflown': isOverflown,
        'has-fade-start': !arrivedState.left,
        'has-fade-end': !arrivedState.right,
      },
      containerClass,
    ]"
    :style="containerStyle"
  >
    <!-- Left arrow -->
    <div
      v-if="arrows === 'outside' || !arrivedState.left"
      class="arrow arrow--left"
      :class="[{ 'is-active': !arrivedState.left }, arrowClass]"
      :style="arrowStyle"
    >
      <Btn
        name="scroll-left"
        :disabled="arrivedState.left"
        :tabindex="arrowTabindex"
        no-press-effect
        :aria-label="$t('general.previous')"
        size="xs"
        class="self-center"
        no-dim
        no-hover-effect
        icon="i-lucide:chevron-left"
        @pointerdown.stop.prevent="handleScrollViaBtn(false, 'x', $event)"
        @click="handleKeyboardClick($event, false)"
      />
    </div>

    <div
      ref="scrollEl"
      :tabindex="contentTabindex"
      class="content hide-scrollbar"
      :class="contentClass"
      :style="contentStyle"
    >
      <slot />
    </div>

    <!-- Right arrow -->
    <div
      v-if="arrows === 'outside' || !arrivedState.right"
      class="arrow arrow--right"
      :class="[{ 'is-active': !arrivedState.right }, arrowClass]"
      :style="arrowStyle"
    >
      <Btn
        name="scroll-right"
        :disabled="arrivedState.right"
        :tabindex="arrowTabindex"
        no-press-effect
        :aria-label="$t('general.next')"
        size="xs"
        class="self-center"
        no-dim
        no-hover-effect
        icon="i-lucide:chevron-right"
        @pointerdown.stop.prevent="handleScrollViaBtn(true, 'x', $event)"
        @click="handleKeyboardClick($event, true)"
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.scroller-horizontal {
  position: relative;
  display: flex;
  overflow: hidden;
}

.content {
  display: flex;
  flex-grow: 1;
  overflow: auto;
}

.arrow {
  color: light-dark(rgb(var(--color-text-muted-rgb, 82 82 82)), rgb(var(--color-text-muted-rgb, 163 163 163)));

  &:hover {
    color: black;
  }
}

.dark .arrow:hover {
  color: white;
}

.arrows--inside {
  .arrow {
    position: absolute;
    top: 50%;
    z-index: 5;
    display: flex;
    width: 2rem;
    height: 100%;
    max-height: 5rem;
    translate: 0 -50%;
    pointer-events: none;

    .btn {
      opacity: 0.2;
      pointer-events: auto;
    }

    &:not(.is-active) {
      .btn {
        opacity: 0;
        pointer-events: none;
      }
    }

    &.is-active {
      > .btn {
        opacity: 0.85;

        &:hover {
          background-color: white;
        }
      }
    }

    &--right {
      right: 0;
      justify-content: flex-end;
    }

    &--left {
      left: 0;
      justify-content: flex-start;
    }
  }
}

.dark .arrows--inside .arrow.is-active > .btn:hover {
  background-color: rgb(0 0 0 / 0.5);
}

.arrows--outside {
  column-gap: 0.25rem;

  .arrow {
    position: relative;
    display: flex;
    align-items: center;
  }

  .arrow:not(.is-active) {
    > .btn {
      opacity: 0.15;
      pointer-events: none;
    }
  }
}
</style>
