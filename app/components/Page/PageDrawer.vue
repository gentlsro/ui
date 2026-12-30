<script setup lang="ts">
// Types
import type { IPageDrawerProps } from './types/page-drawer-props.type'

// Store
import { useLayoutStore } from '../../stores/layout.store'

// Constants
import { $bp, BREAKPOINTS } from '../../constants/breakpoints'
import { PAGE_DRAWER_DEFAULT_PROPS } from './constants/page-drawer-default-props.constant'

const props = withDefaults(defineProps<IPageDrawerProps>(), {
  ...getComponentProps('pageDrawer'),
})

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('pageDrawer', props)
})

// Store
const { drawerWidth, isDrawerMini, navigationHeight } = storeToRefs(useLayoutStore())

// Layout
const model = defineModel<boolean>({ default: false })
const isMini = defineModel<boolean>('mini', { default: false })

// Resizing
const width = defineModel<number>('width', { default: getComponentProps('pageDrawer').width })

// The page wrapper positions itself from the store, so it follows the resize
const drawerWidthRef = computed({
  get: () => drawerWidth.value[props.side],
  set: value => {
    drawerWidth.value[props.side] = value
  },
})

syncRef(width, drawerWidthRef)

// The page wrapper needs the mini width and the mini state as well, otherwise
// it offsets the page by the configured default, not by this drawer's width
watchEffect(() => {
  drawerWidth.value[`${props.side}Mini`] = props.miniWidth
  isDrawerMini.value[props.side] = isMini.value
})

const { handlePointerDown, isResizing } = useDrawerResize({
  width,
  side: () => props.side,
})

const isResizable = computed(() => !!props.resizableConfig?.enabled)

const classes = computed(() => {
  return [
    `page-drawer--${props.side}`,
    isMini.value ? 'w-(--drawerMiniWidth)' : 'w-(--drawerWidth)',
    {
      'is-mini': isMini.value,
      'is-open': model.value,
      'is-resizing': isResizing.value,
    },
  ]
})

const styles = computed(() => {
  return {
    container: {
      '--drawerWidth': `${width.value}px`,
      '--drawerMiniWidth': `${props.miniWidth}px`,
      '--navHeight': `${navigationHeight.value}px`,
    },
  }
})

// Styles - container
const containerClass = computed(() => {
  return mergedProps.value?.ui?.containerClass?.({
    defaults: PAGE_DRAWER_DEFAULT_PROPS.ui.containerClass(),
    isMini: isMini.value,
  })
})

const containerStyle = computed(() => {
  return mergedProps.value?.ui?.containerStyle?.({ isMini: isMini.value })
})

// Styles - content
const contentClass = computed(() => {
  return mergedProps.value?.ui?.contentClass?.({
    defaults: PAGE_DRAWER_DEFAULT_PROPS.ui.contentClass(),
    isMini: isMini.value,
  })
})

const contentStyle = computed(() => {
  return mergedProps.value?.ui?.contentStyle?.({ isMini: isMini.value })
})

// Styles - bottom
const bottomClass = computed(() => {
  return mergedProps.value?.ui?.bottomClass?.({
    defaults: PAGE_DRAWER_DEFAULT_PROPS.ui.bottomClass(),
    isMini: isMini.value,
  })
})

const bottomStyle = computed(() => {
  return mergedProps.value?.ui?.bottomStyle?.({ isMini: isMini.value })
})

// Styles - filler
const fillerClass = computed(() => {
  return mergedProps.value?.ui?.fillerClass?.({
    defaults: PAGE_DRAWER_DEFAULT_PROPS.ui.fillerClass(),
    isMini: isMini.value,
  })
})

const fillerStyle = computed(() => {
  return mergedProps.value?.ui?.fillerStyle?.({ isMini: isMini.value })
})

// Below the absolute breakpoint the drawer is a sheet over the page, which Escape dismisses
const isOverlay = $bp.smaller(() => props.absoluteBreakpoint ?? 'md')

// Escape and outside presses, through the layer stack every overlay shares
const drawerEl = useTemplateRef<HTMLElement>('drawerEl')

useDrawerLayer({
  el: () => drawerEl.value,
  isOpen: () => model.value,
  closeOnPressOutside: () => props.closeOnClickOutside,
  closeOnEscape: () => isOverlay.value,
  ignore: () => props.ignoreClickOutside,
  onClose: () => {
    model.value = false
  },
})

// Breakpoints are instance props, so media queries cannot live in the SFC stylesheet.
useHead(() => {
  const side = props.side ?? 'left'
  const selector = `.page-drawer--${side}`
  const absoluteMaxWidth = BREAKPOINTS[props.absoluteBreakpoint ?? 'md'] - 1
  const fullWidthMaxWidth = BREAKPOINTS[props.absoluteFullWidthBreakpoint ?? 'md'] - 1

  // `!important`: the resizer's own scoped rule is as specific and may load later
  return {
    style: [{
      key: `page-drawer-${side}`,
      textContent: `
        @media (max-width: ${fullWidthMaxWidth}px) {
          ${selector}:not(.is-mini) {
            width: 100%;
          }
        }

        @media (max-width: ${absoluteMaxWidth}px) {
          ${selector} .drawer-resizer {
            display: none !important;
          }

          ${selector}.is-open:not(.is-mini) ~ .page-wrapper {
            margin-left: 0 !important;
            margin-right: 0 !important;
            transform: translateX(0) !important;
          }
        }
      `,
    }],
  }
})
</script>

<template>
  <aside
    ref="drawerEl"
    class="page-drawer group"
    :class="[classes, containerClass]"
    :style="[styles.container, containerStyle]"
  >
    <div
      v-if="!fullHeight"
      class="page-drawer-filler"
      :class="fillerClass"
      :style="fillerStyle"
    />

    <div
      class="page-drawer-content"
      :class="contentClass"
      :style="contentStyle"
    >
      <slot :mini="isMini" />
    </div>

    <div
      v-if="!noBottom"
      class="page-drawer-bottom"
      :class="bottomClass"
      :style="bottomStyle"
    >
      <slot name="bottom">
        <Btn
          preset="CHEVRON_RIGHT"
          :aria-label="isMini ? $t('general.expand') : $t('general.collapse')"
          :aria-expanded="String(!isMini)"
          :ripple="false"
          size="sm"
          class="!w-full !text-black dark:!text-white"
          :class="{ 'rotate-180': isMini === (props.side === 'right') }"
          @click="isMini = !isMini"
        />
      </slot>
    </div>

    <!-- Resizer -->
    <DrawerResizer
      v-if="isResizable && !isMini && model"
      :side="props.side"
      :is-resizing
      @pointerdown="handlePointerDown"
    />
  </aside>
</template>

<style lang="scss" scoped>
header.is-hidden ~ .page-drawer {
  .page-drawer-filler {
    background-color: #f6f6f6;
  }
}

.dark header.is-hidden ~ .page-drawer {
  .page-drawer-filler {
    background-color: #222222;
  }
}

.page-drawer {
  /* visibility flips at the end of the slide out (and at the start of the slide in);
     Tailwind 4's `translate-*` slides through `translate` */
  transition-property: width, translate, transform, visibility;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;

  // The width follows the pointer while resizing, so it must not transition
  &.is-resizing {
    transition-property: translate, transform, visibility;
  }

  // A closed drawer is slid off-screen; hiding it also keeps it out of the tab order
  &:not(.is-open) {
    visibility: hidden;
  }

  &-filler {
    height: min(52px, var(--navHeight));
  }

  &--left {
    left: 0;
    translate: -100% 0;

    &.is-open {
      translate: 0 0;
    }
  }

  &--right {
    right: 0;
    order: 2;
    translate: 100% 0;

    &.is-open {
      translate: 0 0;
    }
  }
}
</style>
