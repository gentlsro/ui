<script setup lang="ts" vapor>
// Types
import type { IPageWrapperProps } from './types/page-wrapper-props.type'

// Store
import { useLayoutStore } from '../../stores/layout.store'

// Theme
import { pageWrapperTheme } from './page-wrapper.theme'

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

const isMobileLayout = computed(() => isViewportMeasured.value ? isMobile.value : isMobileDevice)

const { start: markMounted } = useTimeoutFn(() => isMounted.value = true, 250, { immediate: false })
onMounted(() => {
  isViewportMeasured.value = true
  markMounted()
})

// Styles
const ui = computed(() => {
  const own = mergedProps.value?.ui
  const theme = pageWrapperTheme({
    scrollable: !!route.meta.isPageScrollable,
    padded: props.pad,
    mounted: isMounted.value,
  })

  return {
    base: theme.base({ class: own?.base }),
    content: theme.content({ class: own?.content }),
  }
})
</script>

<template>
  <!-- `page-wrapper` / `page-wrapper__content` stay as hooks: PageDrawer and main.scss select them -->
  <main
    data-slot="page-wrapper"
    :data-scrollable="route.meta.isPageScrollable || undefined"
    :data-padded="pad || undefined"
    :data-mounted="isMounted || undefined"
    :data-mobile="isMobileLayout || undefined"
    :data-move-content="moveContent || undefined"
    class="page-wrapper"
    :class="ui.base"
    :style="pageWrapperStyle"
  >
    <!-- TopBar -->
    <slot name="above" />

    <!-- Breadcrumbs -->
    <Breadcrumbs v-if="breadcrumbs" />

    <!-- Content & Loading -->
    <div
      data-slot="content"
      class="page-wrapper__content"
      :class="ui.content"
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
        <PageWrapperLoading :class="mergedProps.ui?.loading" />
      </slot>
    </div>
  </main>
</template>

<style lang="scss" scoped>
/* Each open drawer sets the offset of its side. The page makes room by its
   margin, or, with `moveContent`, slides by the offsets instead: right of the
   left drawer and left of the right one */
.page-drawer.is-open.page-drawer--left {
  ~ [data-slot='page-wrapper'] {
    --pageOffsetLeft: var(--drawerLeftWidth);

    &:not([data-move-content]) {
      margin-left: var(--pageOffsetLeft);
    }
  }

  &.is-mini ~ [data-slot='page-wrapper'] {
    --pageOffsetLeft: var(--drawerLeftMiniWidth);
  }
}

.page-drawer.is-open.page-drawer--right {
  ~ [data-slot='page-wrapper'] {
    --pageOffsetRight: var(--drawerRightWidth);

    &:not([data-move-content]) {
      margin-right: var(--pageOffsetRight);
    }
  }

  &.is-mini ~ [data-slot='page-wrapper'] {
    --pageOffsetRight: var(--drawerRightMiniWidth);
  }
}

.page-drawer.is-open ~ [data-slot='page-wrapper'][data-move-content] {
  transform: translateX(calc(var(--pageOffsetLeft, 0px) - var(--pageOffsetRight, 0px)));
}
</style>
