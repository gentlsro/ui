<script setup lang="ts" vapor>
import { autoUpdate } from '@floating-ui/dom'
import { arrow, flip, offset, shift, useFloating } from '@floating-ui/vue'

import { useTooltipHost } from './composables/useTooltipHost'
import { tooltipTheme } from './tooltip.theme'

const shared = useTooltipHost()
const { active, contentTarget } = shared
const { getLastFloatingUIZindex } = useFloatingUIUtils()

const tooltipEl = useTemplateRef<HTMLElement>('tooltipEl')
const arrowEl = useTemplateRef<HTMLElement>('arrowEl')

const props = computed(() => active.value?.props.value)
const appearance = computed(() => active.value?.appearance.value)
const referenceEl = computed(() => active.value?.target.value)

// Inside the open modal dialog the target sits in (the page under it is inert)
const layerHost = computed(() => resolveLayerHost(referenceEl.value))

// The host sits early in <body>, so it must outrank the topmost menu or dialog instead of tying with it
const zIndex = computed(() => {
  return active.value ? getLastFloatingUIZindex() + 1 : 2999
})

const middleware = computed(() => [
  offset(props.value?.offset),
  flip(),
  shift(),
  ...(props.value?.noArrow ? [] : [arrow({ element: arrowEl, padding: 8 })]),
])

const {
  floatingStyles,
  placement,
  middlewareData,
} = useFloating(referenceEl, tooltipEl, {
  placement: () => props.value?.placement,
  middleware,
  strategy: 'fixed',
  whileElementsMounted: autoUpdate,
})

const arrowPosition = computed(() => {
  const { x, y } = middlewareData.value.arrow ?? {}

  return {
    left: isNil(x) ? '' : `${x}px`,
    top: isNil(y) ? '' : `${y}px`,
  }
})

// The side the bubble landed on turns its arrow towards the trigger
const side = computed(() => placement.value.split('-')[0] as 'top' | 'bottom' | 'left' | 'right')

const ui = computed(() => {
  const own = appearance.value?.ui
  const theme = tooltipTheme({ side: side.value, plainFont: !!props.value?.noInheritFontStyle })

  return {
    base: theme.base({ class: [appearance.value?.scopeClass, own?.base] }),
    arrow: theme.arrow({ class: own?.arrow }),
  }
})

onBeforeUnmount(shared.dispose)
</script>

<template>
  <Teleport :to="layerHost">
    <div
      v-if="active"
      :id="active.id"
      ref="tooltipEl"
      role="tooltip"
      data-slot="tooltip"
      data-state="open"
      :data-side="side"
      :class="ui.base"
      :style="{
        ...floatingStyles,
        ...appearance?.scopeStyle,
        '--zIndex': zIndex,
      }"
      v-bind="active.attrs.value"
    >
      <div
        v-if="!props?.noArrow"
        ref="arrowEl"
        data-slot="arrow"
        :class="ui.arrow"
        :style="arrowPosition"
      />

      <div
        ref="contentTarget"
        class="contents"
      />
    </div>
  </Teleport>
</template>
