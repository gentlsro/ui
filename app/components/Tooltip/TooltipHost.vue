<script setup lang="ts">
import { useTooltipHost } from './composables/useTooltipHost'
import { tooltipTheme } from './tooltip.theme'

const shared = useTooltipHost()
const { active, contentTarget } = shared

const tooltipEl = useTemplateRef<HTMLElement>('tooltipEl')
const arrowEl = useTemplateRef<HTMLElement>('arrowEl')

const props = computed(() => active.value?.props.value)
const appearance = computed(() => active.value?.appearance.value)
const referenceEl = computed(() => active.value?.target.value)

// Inside the open modal dialog the target sits in (the page under it is inert)
const layerHost = computed(() => resolveLayerHost(referenceEl.value))

// The bubble lives in the top layer (`popover="manual"`), so it shows above the popovers it sits in, such as a
// Selector's menu, whose z-index no other element can beat. Each new target raises it above any popover opened since
function raise(el: HTMLElement | null | undefined) {
  if (!el?.isConnected) {
    return
  }

  if (el.matches(':popover-open')) {
    el.hidePopover()
  }

  el.showPopover()
}

watch(tooltipEl, raise, { flush: 'sync' })
watch(() => active.value?.id, () => raise(tooltipEl.value), { flush: 'sync' })

const { placement } = usePopupPosition({
  anchor: () => referenceEl.value as HTMLElement | null | undefined,
  el: () => tooltipEl.value,
  options: () => ({
    ...parsePlacement(props.value?.placement, 'top'),
    ...resolveOffset(props.value?.offset),
    arrow: () => arrowEl.value,
    arrowPadding: 8,
  }),
})

// The side the bubble landed on turns its arrow towards the trigger
const side = computed(() => parsePlacement(placement.value ?? props.value?.placement, 'top').side)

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
      :popover.prop="'manual'"
      role="tooltip"
      data-slot="tooltip"
      data-state="open"
      :class="ui.base"
      :style="appearance?.scopeStyle"
      v-bind="active.attrs.value"
    >
      <div
        v-if="!props?.noArrow"
        ref="arrowEl"
        data-slot="arrow"
        :class="ui.arrow"
      />

      <div
        ref="contentTarget"
        class="contents"
      />
    </div>
  </Teleport>
</template>
