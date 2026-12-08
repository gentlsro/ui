<script setup lang="ts" vapor>
// Types
import type { IPageWrapperProps } from './types/page-wrapper-props.type'

// Store
import { useLayoutStore } from '../../stores/layout.store'

// Constants
import { PAGE_WRAPPER_DEFAULT_PROPS } from './constants/page-wrapper-default-props.constant'

const props = withDefaults(defineProps<IPageWrapperProps>(), {
  ...getComponentProps('pageWrapper'),
})

// Utils
const route = useRoute()
const { isMobile } = useMobile()
const { isMobile: isMobileDevice } = useDevice()

// The server only knows the device, the client measures the viewport: until
// mounted, the class follows the device, so hydration starts from the server value
const isViewportMeasured = ref(false)

const mergedProps = computed(() => {
  return getComponentMergedProps('pageWrapper', props)
})

// Store
const { navigationHeight, drawerWidth, isDrawerMini } = storeToRefs(useLayoutStore())

// Layout
const isMounted = ref(false)

const pageWrapperStyle = computed(() => {
  return {
    '--navHeight': `${navigationHeight.value}px`,
    '--drawerLeftWidth': `${drawerWidth.value.left}px`,
    '--drawerRightWidth': `${drawerWidth.value.right}px`,
    '--drawerLeftMiniWidth': `${drawerWidth.value.leftMini}px`,
    '--drawerRightMiniWidth': `${drawerWidth.value.rightMini}px`,
    '--activeLeftDrawerWidth': `${isDrawerMini.value.left ? drawerWidth.value.leftMini : drawerWidth.value.left}px`,
    '--activeRightDrawerWidth': `${isDrawerMini.value.right ? drawerWidth.value.rightMini : drawerWidth.value.right}px`,
  }
})

const classes = computed(() => {
  return [
    {
      'is-scrollable': route.meta.isPageScrollable,
      'is-mounted': isMounted.value,
      'is-padded': props.pad,
      'is-mobile': isViewportMeasured.value ? isMobile.value : isMobileDevice,
      'move-content': props.moveContent,
    },
  ]
})

const { start: markMounted } = useTimeoutFn(() => isMounted.value = true, 250, { immediate: false })
onMounted(() => {
  isViewportMeasured.value = true
  markMounted()
})

// Styles - container
const containerClass = computed(() => {
  return mergedProps.value?.ui?.containerClass?.({
    defaults: PAGE_WRAPPER_DEFAULT_PROPS.ui.containerClass(),
  })
})

const containerStyle = computed(() => {
  return mergedProps.value?.ui?.containerStyle?.()
})

// Styles - content
const contentClass = computed(() => {
  return mergedProps.value?.ui?.contentClass?.({
    defaults: PAGE_WRAPPER_DEFAULT_PROPS.ui.contentClass(),
  })
})

const contentStyle = computed(() => {
  return mergedProps.value?.ui?.contentStyle?.()
})
</script>

<template>
  <main
    class="page-wrapper"
    :class="[classes, containerClass]"
    :style="[pageWrapperStyle, containerStyle]"
  >
    <!-- TopBar -->
    <slot name="above" />

    <!-- Breadcrumbs -->
    <Breadcrumbs v-if="breadcrumbs" />

    <!-- Content & Loading -->
    <div
      class="page-wrapper__content"
      :class="contentClass"
      :style="contentStyle"
    >
      <slot name="pageTitle">
        <PageTitle v-bind="pageTitleProps" />
      </slot>

      <!-- Content -->
      <slot v-if="!loading" />

      <!-- Loading -->
      <slot
        v-else
        name="loading"
      >
        <PageWrapperLoading />
      </slot>
    </div>
  </main>
</template>

<style lang="scss" scoped>
.page-wrapper {
  &.is-mounted {
    transition-property: margin, transform;
    transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
    transition-duration: 150ms;

    @media (prefers-reduced-motion: reduce) {
      transition: none;
    }
  }
}

/* Each open drawer sets the offset of its side. The page makes room by its
   margin, or, with `moveContent`, slides by the offsets instead: right of the
   left drawer and left of the right one */
.page-drawer.is-open.page-drawer--left {
  ~ .page-wrapper {
    --pageOffsetLeft: var(--drawerLeftWidth);

    &:not(.move-content) {
      margin-left: var(--pageOffsetLeft);
    }
  }

  &.is-mini ~ .page-wrapper {
    --pageOffsetLeft: var(--drawerLeftMiniWidth);
  }
}

.page-drawer.is-open.page-drawer--right {
  ~ .page-wrapper {
    --pageOffsetRight: var(--drawerRightWidth);

    &:not(.move-content) {
      margin-right: var(--pageOffsetRight);
    }
  }

  &.is-mini ~ .page-wrapper {
    --pageOffsetRight: var(--drawerRightMiniWidth);
  }
}

.page-drawer.is-open ~ .page-wrapper.move-content {
  transform: translateX(calc(var(--pageOffsetLeft, 0px) - var(--pageOffsetRight, 0px)));
}
</style>
