<script setup lang="ts">
// Types
import type { IVerticalScrollerProps } from './types/scroller-props.type'

// Functions
import { useScrollerScroll } from './composables/useScrollerScroll'

// Constants
import { SCROLLER_DEFAULT_PROPS } from './constants/scroller-default-props.constant'

import './styles/scroll-fade.css'

const props = withDefaults(defineProps<IVerticalScrollerProps>(), {
  ...getComponentProps('verticalScroller'),
})

const emits = defineEmits<{
  (e: 'resized'): void
  (e: 'scrolled', x: number): void
}>()

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('verticalScroller', props)
})

// Layout
const sourceY = defineModel<number>('scrollPosition', { default: 0 })

const {
  y,
  scrollEl,
  arrivedState,
  isOverflown,
  measure,
  handleScrollViaBtn,
  handleKeyboardClick,
} = useScrollerScroll(position => emits('scrolled', position), 'y')

syncRef(sourceY, y, { direction: 'both', immediate: false })

onMounted(() => {
  y.value = sourceY.value
})

const resizeTask = useRafTask(() => {
  emits('resized')
  measure()
})
useResizeObserver(scrollEl, resizeTask.schedule)

// Styles
const containerClass = computed(() => {
  return mergedProps.value?.ui?.containerClass?.({
    defaults: SCROLLER_DEFAULT_PROPS.ui.verticalContainerClass(),
  })
})

const containerStyle = computed(() => {
  return mergedProps.value?.ui?.containerStyle?.()
})

const contentClass = computed(() => {
  return mergedProps.value?.ui?.contentClass?.({
    defaults: SCROLLER_DEFAULT_PROPS.ui.verticalContentClass(),
  })
})

const contentStyle = computed(() => {
  return mergedProps.value?.ui?.contentStyle?.()
})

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
  scroll: (top: number, diff?: boolean) => {
    if (diff) {
      y.value = y.value + top
    } else {
      y.value = top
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
    class="scroller-vertical"
    :class="[
      `arrows--${arrows}`,
      {
        'is-overflown': isOverflown,
        'has-fade-start': !arrivedState.top,
        'has-fade-end': !arrivedState.bottom,
      },
      containerClass,
    ]"
    :style="containerStyle"
  >
    <!-- Top arrow -->
    <div
      v-if="arrows === 'outside' || !arrivedState.top"
      class="arrow arrow--top"
      :class="[{ 'is-active': !arrivedState.top }, arrowClass]"
      :style="arrowStyle"
    >
      <Btn
        name="scroll-top"
        :disabled="arrivedState.top"
        no-press-effect
        :aria-label="$t('general.previous')"
        size="xs"
        class="self-center"
        no-dim
        no-hover-effect
        icon="i-lucide:chevron-up"
        @pointerdown.stop.prevent="handleScrollViaBtn(false, 'y', $event)"
        @click="handleKeyboardClick($event, false)"
      />
    </div>

    <div
      ref="scrollEl"
      class="content hide-scrollbar"
      :class="contentClass"
      :style="contentStyle"
    >
      <slot />
    </div>

    <!-- Bottom arrow -->
    <div
      v-if="arrows === 'outside' || !arrivedState.bottom"
      class="arrow arrow--bottom"
      :class="[{ 'is-active': !arrivedState.bottom }, arrowClass]"
      :style="arrowStyle"
    >
      <Btn
        name="scroll-bottom"
        :disabled="arrivedState.bottom"
        no-press-effect
        :aria-label="$t('general.next')"
        size="xs"
        class="self-center"
        no-dim
        no-hover-effect
        icon="i-lucide:chevron-down"
        @pointerdown.stop.prevent="handleScrollViaBtn(true, 'y', $event)"
        @click="handleKeyboardClick($event, true)"
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.scroller-vertical {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  overflow: hidden;
}

.content {
  display: flex;
  flex: 1 1 0%;
  flex-direction: column;
  width: 100%;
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
    z-index: 5;
    display: flex;
    width: 100%;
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

    &--bottom {
      bottom: 0;
      justify-content: center;
    }

    &--top {
      top: 0;
      justify-content: center;
    }
  }
}

.dark .arrows--inside .arrow.is-active > .btn:hover {
  background-color: rgb(0 0 0 / 0.5);
}

.arrows--outside {
  row-gap: 0.25rem;

  .arrow {
    position: relative;
    display: flex;
    justify-content: center;
  }

  .arrow:not(.is-active) {
    > .btn {
      opacity: 0.15;
      pointer-events: none;
    }
  }
}
</style>
