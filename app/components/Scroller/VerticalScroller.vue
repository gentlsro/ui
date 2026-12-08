<script setup lang="ts" vapor>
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
        :aria-label="$t('general.previous')"
        size="xs"
        self-center
        no-dim
        no-hover-effect
        icon="i-majesticons:chevron-up"
        @pointerdown.stop.prevent="handleScrollViaBtn(false, 'y', $event)"
        @click="handleKeyboardClick($event, false)"
      />
    </div>

    <div
      ref="scrollEl"
      hide-scrollbar
      class="content"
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
        :aria-label="$t('general.next')"
        size="xs"
        self-center
        no-dim
        no-hover-effect
        icon="i-majesticons:chevron-down"
        @pointerdown.stop.prevent="handleScrollViaBtn(true, 'y', $event)"
        @click="handleKeyboardClick($event, true)"
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.scroller-vertical {
  @apply flex flex-col relative items-center overflow-hidden;
}

.content {
  @apply flex flex-col flex-1 overflow-auto w-full;
}

.arrow {
  @apply color-ca dark:hover:color-white hover:color-black;
}

.arrows--inside {
  .arrow {
    @apply absolute w-full flex z-5 pointer-events-none;

    .btn {
      @apply opacity-20 pointer-events-auto;
    }

    &:not(.is-active) {
      .btn {
        @apply opacity-0 pointer-events-none;
      }
    }

    &.is-active {
      > .btn {
        @apply opacity-85 hover:bg-white dark:hover:bg-black/50;
      }
    }

    &--bottom {
      @apply bottom-0 justify-center;
    }

    &--top {
      @apply top-0 justify-center;
    }
  }
}

.arrows--outside {
  @apply gap-x-1;

  .arrow {
    @apply relative;
  }

  .arrow:not(.is-active) {
    > .btn {
      @apply opacity-15 pointer-events-none;
    }
  }
}
</style>
