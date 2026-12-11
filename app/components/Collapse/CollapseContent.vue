<script setup lang="ts" vapor>
import { bindPanel } from '@ui-sdk/core'

import type { ICollapseProps } from './types/collapse-props.type'

import { collapseTheme } from './collapse.theme'

type IProps = Pick<ICollapseProps, 'ui' | 'floating' | 'noTransition' | 'noHeightCalculation' | 'contentHeight' | 'maxContentHeight' | 'autoAdjustHeight'>
  & { isOpen: boolean, contentId?: string }

const props = defineProps<IProps>()
const emits = defineEmits<{
  (e: 'before-show'): void
  (e: 'before-hide'): void
  (e: 'show'): void
  (e: 'hide'): void

  /** Find in page matched text in the closed panel: the browser shows it, the Collapse opens */
  (e: 'reveal'): void
}>()

const contentEl = useTemplateRef<HTMLDivElement>('contentEl')
const contentInnerEl = useTemplateRef<HTMLDivElement>('contentInnerEl')

// `noHeightCalculation` (the old switch for measuring in JS) opens and closes at once, as `noTransition` does
const isAnimated = computed(() => !props.noTransition && !props.noHeightCalculation)

// A closed panel stays shown while it folds away; the height animates while either runs
const isExiting = ref(false)
const isAnimating = ref(false)
// (an `autoAdjustHeight` resize runs: the content overflows the panel until it ends, so clip it, as the open does)
const isResizing = ref(false)

watch(() => props.isOpen, isOpen => {
  if (isOpen) {
    emits('before-show')
  } else {
    emits('before-hide')
  }

  // (a panel reopened while it folds away stops folding)
  isExiting.value = !isOpen && isAnimated.value
  isAnimating.value = isExiting.value
  isResizing.value = false
}, { flush: 'sync' })

/**
 * `@ui-sdk/core`'s panel animates the height between 0 and `--collapse-height`
 * (`data-starting-style` on its first frame, `data-ending-style` while it
 * folds), keeps the closed panel findable (`hidden="until-found"`) and moves
 * the focus out of a panel that closes around it
 */
let isMounted = false
let unbindPanel: (() => void) | undefined

/**
 * The panel's open `block-size`: its content (a `contentHeight` caps it, and the overflow scrolls), plus the
 * padding and border of a `border-box` panel. Its `scrollHeight` would count the overflow and leave out the border
 */
function getOpenHeight(panel: HTMLElement) {
  return `${measureOpenHeight(panel)}px`
}

function measureOpenHeight(panel: HTMLElement): number {
  const inner = contentInnerEl.value

  if (!inner) {
    return panel.scrollHeight
  }

  type IEdge = 'paddingTop' | 'paddingBottom' | 'borderTopWidth' | 'borderBottomWidth' | 'marginTop' | 'marginBottom'

  const px = (style: CSSStyleDeclaration, ...names: IEdge[]): number => {
    return names.reduce((sum, name) => sum + (Number.parseFloat(style[name]) || 0), 0)
  }

  const panelStyle = getComputedStyle(panel)
  const isBorderBox = panelStyle.boxSizing === 'border-box'
  // (`block-size` of a `content-box` panel leaves its padding and border out)
  const edges = isBorderBox
    ? px(panelStyle, 'paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth')
    : 0

  return inner.offsetHeight + px(getComputedStyle(inner), 'marginTop', 'marginBottom') + edges
}

onMounted(() => {
  const el = contentEl.value

  if (!el) {
    return
  }

  unbindPanel = bindPanel(el, {
    // (an opening panel is measured by its `scrollHeight`)
    size: (panel, height) => {
      const isOpening = height !== '0px' && height === `${panel.scrollHeight}px`
      const value = isOpening ? getOpenHeight(panel) : height

      panel.style.setProperty('--collapse-height', value)
    },
    isOpen: () => props.isOpen,
    isExiting: () => isExiting.value,
    isFindable: () => true,
    opening: () => {
      if (!isMounted) {
        return 'mount'
      }

      isAnimating.value = isAnimated.value

      return isAnimated.value ? 'animate' : 'instant'
    },
    reveal: () => emits('reveal'),
    trigger: () => {
      const root = el.closest('[data-slot="collapse"]')

      return (root?.querySelector<HTMLElement>(`[aria-controls="${props.contentId}"]`)
        ?? root?.querySelector<HTMLElement>('[data-slot="header"]')) || undefined
    },
    subscribe: listener => watch([() => props.isOpen, isExiting], listener, { flush: 'post' }),
    settled: isOpen => {
      isAnimating.value = false

      if (isOpen) {
        emits('show')
      } else {
        emits('hide')
      }
    },
    exited: () => {
      isExiting.value = false
    },
  })

  isMounted = true
})

onBeforeUnmount(() => unbindPanel?.())

// `autoAdjustHeight`: while open, a change of the content's height animates from the old height to the new one
let lastHeight: number | undefined

const SIZE_PROPERTIES = new Set(['block-size', 'height', 'max-height', 'max-block-size'])

/**
 * Something inside the content animates its own height (a nested Collapse opens or closes): the
 * content already grows and shrinks smoothly, so the panel follows it frame by frame. Animating
 * each frame's step would hold the panel at a stale height and clip the nested panel
 */
function isContentAnimating(inner: HTMLElement) {
  // (a nested panel on its first frame has no transition yet)
  if (inner.querySelector('[data-slot="content"]:is([data-transitioning], [data-starting-style], [data-ending-style])')) {
    return true
  }

  return inner.getAnimations({ subtree: true }).some(animation => {
    return 'transitionProperty' in animation
      && SIZE_PROPERTIES.has((animation as CSSTransition).transitionProperty)
      && animation.playState === 'running'
  })
}

useResizeObserver(
  () => props.autoAdjustHeight && props.isOpen && isAnimated.value ? contentInnerEl.value : undefined,
  () => {
    const el = contentEl.value

    if (!el) {
      return
    }

    // (measured from the content, which the observer follows: the panel's own height lags behind it
    // while it opens, so a height read off the panel then would be stale by the next resize)
    const height = measureOpenHeight(el)
    const from = lastHeight
    lastHeight = height

    if (isAnimating.value) {
      return
    }

    if (contentInnerEl.value && isContentAnimating(contentInnerEl.value)) {
      // (a resize of its own that is still running gives way to the nested one)
      followContent(el)

      return
    }

    // (only a settled panel: an opening one is already heading for the content's height)
    if (from === undefined || from === height || el.style.getPropertyValue('--collapse-height') !== 'auto') {
      return
    }

    isResizing.value = true
    el.style.setProperty('--collapse-height', `${from}px`)
    void el.offsetHeight
    el.style.setProperty('--collapse-height', `${height}px`)

    // (no transition runs, as with reduced motion or a zero duration: no `transitionend` would hand
    // the panel back to its content, and it would keep this height through every later change)
    if (!isSizeTransitioning(el)) {
      followContent(el)
    }
  },
)

function isSizeTransitioning(el: HTMLElement) {
  // (`getAnimations` brings the style up to date, so it sees the transition the new height starts)
  return el.getAnimations().some(animation => {
    return 'transitionProperty' in animation && SIZE_PROPERTIES.has((animation as CSSTransition).transitionProperty)
  })
}

function followContent(el: HTMLElement) {
  el.style.setProperty('--collapse-height', 'auto')
  isResizing.value = false
}

// An auto-adjust resize ended (or the browser dropped it): follow the content again
function onTransitionEnd(event: TransitionEvent) {
  const el = contentEl.value

  // (the browser may name the logical `block-size` by its physical `height`)
  const isBlockSize = event.propertyName === 'block-size' || event.propertyName === 'height'

  if (el && event.target === el && isBlockSize && props.isOpen && !isAnimating.value) {
    followContent(el)
  }
}

// Styles
const ui = computed(() => {
  const theme = collapseTheme({ open: props.isOpen, floating: !!props.floating })

  return {
    content: theme.content({ class: props.ui?.content }),
    contentInner: theme.contentInner({ class: props.ui?.contentInner }),
  }
})

const contentInnerStyle = computed(() => {
  return props.contentHeight !== undefined ? { height: `${props.contentHeight}px` } : undefined
})
</script>

<template>
  <!-- `collapse__content` and `collapse__content-inner` are hooks (tests, consumers): no style of their own -->
  <div
    :id="contentId"
    ref="contentEl"
    data-slot="content"
    class="collapse__content"
    :class="ui.content"
    :hidden.attr="isOpen || isExiting ? undefined : 'until-found'"
    :data-state="isOpen ? 'open' : 'closed'"
    :data-floating="floating || undefined"
    :data-transitioning="isAnimating || isResizing || undefined"
    :data-auto-height="(autoAdjustHeight && isAnimated) || undefined"
    :data-no-transition="!isAnimated || undefined"
    :style="{ maxHeight: maxContentHeight !== undefined ? `${maxContentHeight}px` : undefined }"
    @transitionend="onTransitionEnd"
    @transitioncancel="onTransitionEnd"
  >
    <div
      ref="contentInnerEl"
      data-slot="content-inner"
      class="collapse__content-inner"
      :class="ui.contentInner"
      :style="contentInnerStyle"
    >
      <slot />
    </div>
  </div>
</template>

<style scoped>
.collapse__content {
  block-size: var(--collapse-height, auto);
  transition:
    block-size var(--transitionDuration) var(--transitionTimingFunction),
    opacity var(--transitionDuration) var(--transitionTimingFunction);

  &:is([data-starting-style], [data-ending-style]) {
    block-size: 0;
    opacity: 0;
  }

  &:is([data-transitioning], [data-starting-style], [data-ending-style]) {
    overflow: clip;
  }

  /* `until-found` hides only the content: the panel's own border would still paint */
  &[hidden] {
    border-width: 0;
  }

  &[data-no-transition] {
    transition: none;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
}
</style>
