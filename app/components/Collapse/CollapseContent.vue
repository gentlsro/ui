<script setup lang="ts" vapor>
// Types
import type { ICollapseProps } from './types/collapse-props.type'

// Theme
import { collapseTheme } from './collapse.theme'

type IProps = Pick<ICollapseProps, 'ui' | 'floating' | 'noTransition' | 'noHeightCalculation' | 'contentHeight' | 'maxContentHeight' | 'autoAdjustHeight'>
  & { isOpen: boolean, contentId?: string }

const props = defineProps<IProps>()
const emits = defineEmits<{
  (e: 'before-show'): void
  (e: 'before-hide'): void
  (e: 'show'): void
  (e: 'hide'): void
}>()

// Layout
const contentEl = useTemplateRef<HTMLDivElement>('contentEl')
const contentInnerEl = useTemplateRef<HTMLDivElement>('contentInnerEl')
const inTransition = ref(false)
// Measures when the frame runs: on open, v-show reveals the element only after the
// pre-flush watcher, and the forced layout of the read is the 0px start of the animation
const heightTask = useRafTask((measure: () => number) => {
  const el = contentEl.value
  if (el?.isConnected && props.isOpen && !props.noHeightCalculation) {
    el.style.height = `${measure()}px`
  }
})

function handleTransition(when: 'before' | 'after') {
  const toEmit = [
    when === 'before' ? 'before-' : '',
    props.isOpen ? 'show' : 'hide',
  ]

  // @ts-expect-error
  emits(toEmit.join(''))

  if (props.noHeightCalculation) {
    return
  }

  if (when === 'before' && props.isOpen && !props.noTransition) {
    inTransition.value = true
  } else if (when === 'after') {
    finishTransition()
  }
}

watch(
  () => props.isOpen,
  async (isOpen, _, onCleanup) => {
    let active = true
    onCleanup(() => {
      active = false
      heightTask.cancel()
    })
    if (props.noHeightCalculation) {
      return
    }

    const el = contentEl.value
    if (!el?.isConnected) {
      return
    }

    // Without the CSS transition, nothing animates the height or ends a transition
    if (props.noTransition) {
      el.style.height = ''

      return
    }

    if (isOpen) {
      el.style.height = '0px'

      heightTask.schedule(() => getContentHeight(el.scrollHeight))
    } else {
      el.style.height = `${getContentHeight(el.scrollHeight)}px`

      await nextTick()
      if (active && el === contentEl.value && el.isConnected) {
        el.style.height = '0px'
      }
    }
  },
)

function getFrameHeight(el: HTMLElement) {
  const style = getComputedStyle(el)

  return style.boxSizing === 'border-box'
    ? Number.parseFloat(style.borderTopWidth) + Number.parseFloat(style.borderBottomWidth)
    + Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom)
    : 0
}

// `contentHeight` sizes the inner box: target that box, not content overflowing it
function getContentHeight(actualContentHeight: number) {
  const maxContentHeight = props.maxContentHeight ?? Number.MAX_SAFE_INTEGER
  const el = contentEl.value
  const contentHeight = props.contentHeight !== undefined && el
    ? props.contentHeight + getFrameHeight(el)
    : actualContentHeight

  return Math.min(maxContentHeight, contentHeight)
}

function getAutoContentHeight() {
  const el = contentEl.value
  const inner = contentInnerEl.value
  if (!el || !inner) {
    return 0
  }

  return getContentHeight(inner.scrollHeight + getFrameHeight(el))
}

function finishTransition() {
  if (props.noHeightCalculation) {
    return
  }

  const el = contentEl.value
  inTransition.value = false

  if (el) {
    el.style.height = props.autoAdjustHeight && props.isOpen
      ? `${getAutoContentHeight()}px`
      : ''
    el.style.maxHeight = props.maxContentHeight !== undefined ? `${props.maxContentHeight}px` : ''
  }
}

// Ends the height animation of an open panel (also its auto-adjust resizes); after-leave
// finishes closing. Transitions of descendants bubble here and are not ours.
function onTransitionEnd(event: TransitionEvent) {
  if (event.target === event.currentTarget && props.isOpen) {
    finishTransition()
  }
}

const resizeTarget = computed(() => props.autoAdjustHeight && props.isOpen && !props.noHeightCalculation
  ? contentInnerEl.value
  : undefined)
useResizeObserver(resizeTarget, () => {
  if (contentInnerEl.value) {
    heightTask.schedule(getAutoContentHeight)
  }
})
watch([() => props.contentHeight, () => props.maxContentHeight, () => props.autoAdjustHeight], () => {
  if (props.autoAdjustHeight && contentInnerEl.value && props.isOpen) {
    heightTask.schedule(getAutoContentHeight)
  } else if (contentEl.value && !props.autoAdjustHeight) {
    contentEl.value.style.height = ''
  }
})
watch(() => props.noHeightCalculation, disabled => {
  if (disabled && contentEl.value) {
    heightTask.cancel()
    contentEl.value.style.height = ''
  }
})

// Styles
const ui = computed(() => {
  const theme = collapseTheme({ open: props.isOpen, floating: !!props.floating })

  return {
    content: theme.content({ class: props.ui?.content }),
    contentInner: theme.contentInner({ class: props.ui?.contentInner }),
  }
})

// The panel's own height is animated imperatively: a binding re-run would overwrite it,
// so `contentHeight` lives on the inner box (also in server HTML and when starting open)
const contentInnerStyle = computed(() => {
  return props.contentHeight !== undefined ? { height: `${props.contentHeight}px` } : undefined
})
</script>

<template>
  <Transition
    :css="!noTransition && !noHeightCalculation"
    @before-enter="handleTransition('before')"
    @before-leave="handleTransition('before')"
    @after-enter="handleTransition('after')"
    @after-leave="handleTransition('after')"
  >
    <!-- `collapse__content` and `collapse__content-inner` are hooks (tests, consumers): no style of their own -->
    <div
      v-show="isOpen"
      :id="contentId"
      ref="contentEl"
      data-slot="content"
      class="collapse__content"
      :class="ui.content"
      :data-state="isOpen ? 'open' : 'closed'"
      :data-floating="floating || undefined"
      :data-transitioning="inTransition || undefined"
      :data-auto-height="(autoAdjustHeight && !noTransition && !noHeightCalculation) || undefined"
      :style="{ maxHeight: maxContentHeight !== undefined ? `${maxContentHeight}px` : undefined }"
      @transitionend="onTransitionEnd"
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
  </Transition>
</template>

<style scoped>
.collapse__content[data-auto-height] {
  transition: height var(--transitionDuration) var(--transitionTimingFunction);
}

.collapse__content[data-transitioning] {
  overflow: hidden;
}

/* Transition */
.v-enter-active,
.v-leave-active {
  overflow: hidden;
  transition-duration: var(--transitionDuration);
  transition-property: height, opacity;
  transition-timing-function: var(--transitionTimingFunction);
}

.v-enter-from,
.v-leave-to {
  overflow: hidden;
  opacity: 0;
}
</style>
