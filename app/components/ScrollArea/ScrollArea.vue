<script setup lang="ts" vapor>
import PerfectScrollbar from 'perfect-scrollbar'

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

// Layout
const scrollArea = useTemplateRef<HTMLDivElement>('scrollArea')
const ps = shallowRef<PerfectScrollbar>()

let initTimer: ReturnType<typeof setTimeout> | undefined
let scrollTimer: ReturnType<typeof setTimeout> | undefined
let updateFrame: number | undefined

// Observed content
const contentEls = computedWithControl(
  () => [scrollArea.value],
  () => {
    if (!scrollArea.value) {
      return []
    }

    const children = scrollArea.value?.children ?? []

    // Rails do not exist until initialization; keep all actual slot children.
    return Array.from(children).filter((element): element is HTMLElement | SVGElement => {
      return (element instanceof HTMLElement || element instanceof SVGElement)
        && !element.classList.contains('ps__rail-x')
        && !element.classList.contains('ps__rail-y')
    })
  },
)

// Scrollbar initialization
let lastOptions: PerfectScrollbar.Options | undefined

function getOptions(): PerfectScrollbar.Options {
  const options = {
    wheelSpeed: 0.75,
    scrollXMarginOffset: 1,
    scrollYMarginOffset: 1,
    ...(props.options || {}),
  }

  if (options.handlers) {
    options.handlers = [...options.handlers]
  }

  return options
}

function init() {
  if (scrollArea.value && !ps.value) {
    const options = getOptions()
    lastOptions = options
    ps.value = new PerfectScrollbar(scrollArea.value, options)
  }

  return ps.value
}

watch(
  () => props.options,
  () => {
    if (!scrollArea.value || !ps.value) {
      return
    }

    const nextOptions = getOptions()
    if (isEqual(nextOptions, lastOptions)) {
      return
    }

    const { scrollLeft, scrollTop } = scrollArea.value
    ps.value.destroy()
    ps.value = undefined
    const nextPs = init()

    if (scrollArea.value) {
      scrollArea.value.scrollLeft = scrollLeft
      scrollArea.value.scrollTop = scrollTop
      nextPs?.update()
    }
  },
  { deep: true, flush: 'post' },
)

// Lifecycle
onMounted(() => {
  // Wait for the surrounding overlay transition to avoid flashing scrollbars
  // while its dimensions are still changing. `immediate` skips this delay.
  if (scrollArea.value) {
    const parentFloatingUI = scrollArea.value.closest<HTMLElement>('.menu, .dialog')

    if (parentFloatingUI?.hasAttribute('data-transition') && !props.immediate) {
      const transitionDurationString = parentFloatingUI.style.getPropertyValue('--transitionDuration')
      const transitionDuration = Number(stringToFloat(transitionDurationString))

      initTimer = setTimeout(init, transitionDuration + 50)
    } else {
      init()
    }
  }
})

onBeforeUnmount(() => {
  // Pending work belongs to this mount and must not touch a detached element.
  clearTimeout(initTimer)
  clearTimeout(scrollTimer)

  if (!isNil(updateFrame)) {
    cancelAnimationFrame(updateFrame)
  }

  ps.value?.destroy()
  ps.value = undefined
})

// Content size changes
useResizeObserver(contentEls, () => {
  // Several children may resize together; coalesce updates into one frame.
  if (!isNil(updateFrame)) {
    cancelAnimationFrame(updateFrame)
  }

  updateFrame = requestAnimationFrame(() => {
    updateFrame = undefined
    ps.value?.update()
  })
})

// Refresh observed elements when slot children are added or removed.
useMutationObserver(scrollArea, () => {
  contentEls.trigger()
}, { childList: true })

// Styles
const theme = scrollAreaTheme()

const ui = computed(() => ({
  base: theme.base({ class: mergedProps.value?.ui?.base }),
}))

// Public API
defineExpose({
  element: scrollArea,
  update: () => ps.value?.update(),
  scrollToBottom: () => {
    if (scrollArea.value) {
      // Defer the scroll so synchronous content changes can reach the DOM first.
      clearTimeout(scrollTimer)
      scrollTimer = setTimeout(() => {
        if (scrollArea.value) {
          scrollArea.value.scrollTop = scrollArea.value.scrollHeight
        }
      }, 0)
    }
  },
})
</script>

<template>
  <div
    ref="scrollArea"
    data-slot="scroll-area"
    :class="ui.base"
  >
    <slot />
  </div>
</template>
