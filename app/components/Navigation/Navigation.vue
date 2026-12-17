<script setup lang="ts">
import { uiConfig } from '$uiConfig'

// Types
import type { INavigationProps } from './types/navigation-props.type'

// Store
import { useLayoutStore } from '../../stores/layout.store'

// Constants
import { NAVIGATION_DEFAULT_PROPS } from './constants/navigation-default-props.constant'
import { isFixedBodyLocked } from '../../composables/useFixedBodyLock'

const props = withDefaults(defineProps<INavigationProps>(), {
  ...getComponentProps('navigation'),
})

// Constants
// How many pixels do I need to scroll 'top' to reveal navigation after being hidden
const SCROLL_TRIGGER_PX = 80

// Store
const {
  navigationHeight,
  isDrawerOpen,
} = storeToRefs(useLayoutStore())

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('navigation', props)
})

// Layout
const minHeight = uiConfig.navigation.defaultNavigationHeight
const headerEl = useTemplateRef('headerEl')
const navigationEl = useTemplateRef('navigationEl')
// `useElementSize` writes its initial size as soon as the element mounts, before the first measurement; it starts
// from the height the page already uses (server render or the previous navigation), not 0
const { height } = useElementSize(headerEl, { width: 0, height: navigationHeight.value })

watchEffect(() => {
  if (headerEl.value) {
    navigationHeight.value = height.value
  }
})

// Scroll utils
const lastScrollDirection = ref<'up' | 'down'>('down')
const diff = ref(0)

// No `throttle`: VueUse throttles the scroll handler without its leading call,
// and so drops every scroll event that comes more than the delay after the
// previous one (each frame at 60Hz), and the header never hid
const { y: windowY } = useScroll(() => import.meta.client ? window : null)

// While a bottom sheet pins the page (`useFixedBodyLock`), the window's scroll reads 0 and then jumps back: keep the
// last real position, so the header neither slides in behind the sheet nor hides again when it closes
const y = ref(0)

watch(windowY, value => {
  if (!isFixedBodyLocked.value) {
    y.value = value
  }
}, { immediate: true })

const isScrolled = computed(() => y.value > 0)

watch(y, (oldY, y) => {
  let newScrollDirection: 'up' | 'down'

  if (oldY > y) {
    newScrollDirection = 'down'
  } else {
    newScrollDirection = 'up'
  }

  // Reset diff if direction changes
  if (lastScrollDirection.value !== newScrollDirection) {
    diff.value = 0
  }

  diff.value += Math.abs(oldY - y)
  lastScrollDirection.value = newScrollDirection
})

const isNavigationHidden = computed(() => {
  if (!navigationEl.value || props.noHide) {
    return false
  }

  const hasScrollerMoreThanNavigationHeight = y.value >= navigationEl.value.offsetHeight
  const hasScrolledDown = lastScrollDirection.value === 'down'

  const hasScrolledUpEnough = !(
    diff.value > SCROLL_TRIGGER_PX && lastScrollDirection.value === 'up'
  )

  return (
    hasScrollerMoreThanNavigationHeight
    && (hasScrolledDown || hasScrolledUpEnough)
  )
})

// Classes
const classes = computed(() => {
  return [
    {
      'has-shadow': isScrolled.value && !props.noShadow,
      'is-hidden': isNavigationHidden.value && !isDrawerOpen.value.left && !isDrawerOpen.value.right,
      'is-sticky': props.sticky,
    },
  ]
})

// Styles - header
const headerClass = computed(() => {
  return mergedProps.value?.ui?.headerClass?.({
    defaults: NAVIGATION_DEFAULT_PROPS.ui.headerClass(),
  })
})

const headerStyle = computed(() => {
  return mergedProps.value?.ui?.headerStyle?.()
})

// Styles - navigation
const navigationClass = computed(() => {
  return mergedProps.value?.ui?.navigationClass?.({
    defaults: NAVIGATION_DEFAULT_PROPS.ui.navigationClass(),
  })
})

const navigationStyle = computed(() => {
  return mergedProps.value?.ui?.navigationStyle?.()
})
</script>

<template>
  <header
    ref="headerEl"
    class="navigation-wrapper group/navigation z-(--zNavigation)"
    :class="[classes, headerClass]"
    :style="{ ...headerStyle, minHeight: `${minHeight}px` }"
  >
    <div
      ref="navigationEl"
      :class="navigationClass"
      :style="navigationStyle"
    >
      <slot />
    </div>
  </header>
</template>
