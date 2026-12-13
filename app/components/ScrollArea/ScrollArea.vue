<script setup lang="ts">
// A VDOM component on purpose: ui-sdk's `usePrimitive` refuses a Vapor owner. It binds the scroll area's slots by
// hand, as gentl-solid's ScrollArea does: native scrolling with thin overlay scrollbars
import { createScrollAreaController, scrollArea } from '@ui-sdk/core/scroll-area'
import type { ScrollAreaOptions } from '@ui-sdk/core/scroll-area'
import { usePrimitive } from '@ui-sdk/vue/primitive'
import { mergeProps } from 'vue'

// Types
import type { IScrollAreaProps } from './types/scroll-area-props.type'

// Theme
import { scrollAreaTheme } from './scroll-area.theme'

const props = withDefaults(defineProps<IScrollAreaProps>(), {
  ...getComponentProps('scrollArea'),
})

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('scrollArea', props)
})

// Scroll area
const controller = props.controller ?? createScrollAreaController()

const sdk = usePrimitive(scrollArea, (): ScrollAreaOptions => ({
  type: props.type,
  scrollHideDelay: props.scrollHideDelay,
  stickToEnd: props.stickToEnd,
  controller,
}))

const viewportEl = shallowRef<HTMLDivElement | null>(null)

const hasVertical = computed(() => props.orientation !== 'horizontal')
const hasHorizontal = computed(() => props.orientation !== 'vertical')

// A scrollbar and its thumb per axis: the `id` keeps each axis's bindings apart
const bars = computed(() => [
  ...(hasVertical.value ? [{ id: 'y', orientation: 'vertical' as const }] : []),
  ...(hasHorizontal.value ? [{ id: 'x', orientation: 'horizontal' as const }] : []),
])

// An axis without a scrollbar does not scroll: its content wraps (vertical) or stays one line high (horizontal)
const viewportStyle = computed(() => {
  if (!hasHorizontal.value) {
    return { overflowX: 'hidden' as const }
  }

  return hasVertical.value ? undefined : { overflowY: 'hidden' as const }
})

const contentStyle = computed(() => hasHorizontal.value ? undefined : { minWidth: '0' })

// Styles
const theme = scrollAreaTheme()

const ui = computed(() => {
  const classes = mergedProps.value?.ui

  return {
    base: theme.base({ class: classes?.base }),
    viewport: theme.viewport({ class: classes?.viewport }),
    content: theme.content({ class: classes?.content }),
    scrollbar: theme.scrollbar({ class: classes?.scrollbar }),
    thumb: theme.thumb({ class: classes?.thumb }),
    corner: theme.corner({ class: classes?.corner }),
  }
})

// A virtualizer needs its own refs on the same two elements. Let the SDK compose
// them with its refs so there is still only one scroll target and one tab stop.
function bind(part: 'viewport' | 'content', setElement?: (el: HTMLDivElement | null) => void) {
  const style = part === 'viewport' ? viewportStyle.value : contentStyle.value

  function ref(el: HTMLDivElement | null) {
    if (part === 'viewport') {
      viewportEl.value = el
    }

    setElement?.(el)
  }

  return mergeProps(sdk.slot(part, undefined, { ref }), { class: ui.value[part], style })
}

// Public API
defineExpose({
  /** The scrolling element (the viewport) */
  element: viewportEl,
  /** Measures the content again, after a change the scroll area cannot observe */
  update: () => sdk.api.internal.refresh(),
  scrollToEnd: controller.scrollToEnd,
  scrollToStart: controller.scrollToStart,
  scrollToBottom: () => controller.scrollToEnd(),
})
</script>

<template>
  <div
    data-slot="scroll-area"
    v-bind="sdk.slot('root')"
    :class="ui.base"
  >
    <slot
      name="viewport"
      :bind
    >
      <div v-bind="bind('viewport')">
        <div v-bind="bind('content')">
          <slot />
        </div>
      </div>
    </slot>

    <div
      v-for="bar in bars"
      :key="bar.id"
      v-bind="sdk.slot('scrollbar', bar)"
      :class="ui.scrollbar"
    >
      <div
        v-bind="sdk.slot('thumb', bar)"
        :class="ui.thumb"
      />
    </div>

    <div
      v-if="hasVertical && hasHorizontal"
      v-bind="sdk.slot('corner')"
      :class="ui.corner"
    />
  </div>
</template>
