<script setup lang="ts">
// Types
import type { IDrawerProps } from './types/drawer-props.type'

// Constants
import { BREAKPOINTS } from '../../constants/breakpoints'
import { DRAWER_DEFAULT_PROPS } from './constants/drawer-default-props.constant'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<IDrawerProps>(), {
  ...getComponentProps('drawer'),
})

const emits = defineEmits<{
  (e: 'hide'): void
  (e: 'show'): void
  (e: 'before-hide'): void
  (e: 'before-show'): void
}>()

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('drawer', props)
})

// Layout
const model = defineModel<boolean>({ default: false })

const title = computed(() => {
  if (typeof props.title === 'function') {
    return props.title()
  }

  return props.title
})

// Positioning
const isBelowAbsoluteBreakpoint = useMediaQuery(() => {
  return props.absoluteBreakpoint
    ? `(max-width: ${BREAKPOINTS[props.absoluteBreakpoint] - 1}px)`
    : 'not all'
})

const isAbsolute = computed(() => !!props.absolute || isBelowAbsoluteBreakpoint.value)
const isRelative = computed(() => props.mode === 'relative' && !isAbsolute.value)

// In the `relative` mode the drawer collapses its width when closed
const isCollapsed = computed(() => isRelative.value && !model.value)

// Resizing
const width = defineModel<number>('width', { default: 480 })

const { handlePointerDown, isResizing } = useDrawerResize({
  width,
  side: () => props.side,
})

const isResizable = computed(() => !!props.resizableConfig?.enabled)

const classes = computed(() => {
  return [
    `drawer--${props.side}`,
    {
      'is-open': model.value,
      'is-full-height': props.fullHeight,
      'is-absolute': isAbsolute.value,
      'is-relative': isRelative.value,
      'is-no-transition': props.noTransition,
      'is-resizing': isResizing.value,
    },
  ]
})

const styles = computed(() => {
  return {
    '--drawerWidth': `${width.value}px`,
    'width': isCollapsed.value ? '0px' : `min(${width.value}px, var(--visual-viewport-width, 100dvw))`,
  }
})

// Styles - container
const containerClass = computed(() => {
  return mergedProps.value?.ui?.containerClass?.({
    defaults: DRAWER_DEFAULT_PROPS.ui.containerClass(),
  })
})

const containerStyle = computed(() => {
  return mergedProps.value?.ui?.containerStyle?.()
})

// (teleported out of its scope's element: it carries the scope's UI theme itself)
const uiThemeScope = useUIThemeScope()

function handleTransition(
  ev: TransitionEvent,
  state: 'start' | 'end',
) {
  // Tailwind 4's `translate-*` utilities animate `translate`, older ones `transform`
  const animatedProperties = isRelative.value ? ['width'] : ['translate', 'transform']

  // Transitions of the content (a Collapse chevron…) bubble up here as well
  if (ev.target === drawerEl.value && animatedProperties.includes(ev.propertyName)) {
    const toEmit = [
      state === 'start' ? 'before-' : '',
      model.value ? 'show' : 'hide',
    ]

    // @ts-expect-error
    emits(toEmit.join(''))
  }
}

// Without a transition there are no transition events to derive the
// `show`/`hide` emits from, so emit them around the model change instead
watch(model, isOpen => {
  if (!props.noTransition) {
    return
  }

  if (isOpen) {
    emits('before-show')
    nextTick(() => emits('show'))
  } else {
    emits('before-hide')
    nextTick(() => emits('hide'))
  }
})

// Escape and outside presses, through the layer stack every overlay shares
const drawerEl = useTemplateRef<HTMLElement>('drawerEl')

useDrawerLayer({
  el: () => drawerEl.value,
  isOpen: () => model.value,
  closeOnPressOutside: () => props.closeOnClickOutside,
  closeOnEscape: () => props.closeOnEscape ?? isAbsolute.value,
  ignore: () => props.ignoreClickOutside,
  onClose: () => {
    model.value = false
  },
})
</script>

<template>
  <Teleport
    :disabled="!referenceEl"
    :to="referenceEl"
  >
    <aside
      ref="drawerEl"
      v-bind="$attrs"
      class="drawer"
      :class="[uiThemeScope?.class, classes, containerClass]"
      :style="[uiThemeScope?.style, styles, containerStyle]"
      @transitionstart="handleTransition($event, 'start')"
      @transitionend="handleTransition($event, 'end')"
    >
      <!-- The content scrolls inside, so the resizer stays on the edge, unclipped -->
      <div class="drawer-content flex flex-col flex-1 min-h-0 overflow-auto [gap:inherit]">
        <!-- Title -->
        <slot name="title">
          <DrawerTitle
            v-if="title"
            v-model="model"
            :title
            :ui="mergedProps.ui"
          />
        </slot>

        <slot />
      </div>

      <!-- Resizer -->
      <DrawerResizer
        v-if="isResizable && !isCollapsed"
        :side="props.side"
        :is-resizing
        @pointerdown="handlePointerDown"
      />
    </aside>
  </Teleport>
</template>

<style scoped lang="scss">
.drawer {
  /* `visibility` flips at the end of the slide out (delayed) and at once when
     it opens, so its content can take the focus right away;
     Tailwind 4's `translate-*` slides through `translate` */
  transition:
    opacity ease-out 200ms,
    translate ease-out 200ms,
    transform ease-out 200ms,
    width ease-out 200ms,
    visibility 0s 200ms;

  &.is-open {
    transition-delay: 0s;
  }

  &.is-no-transition {
    transition: none;
  }

  /* The width follows the pointer while resizing (only while open), so it
     must not transition */
  &.is-resizing {
    transition:
      opacity ease-out 200ms,
      translate ease-out 200ms,
      transform ease-out 200ms,
      visibility 0s;
  }

  /* A closed drawer is only faded and slid away; hiding it also takes its
     content out of the tab order and the accessibility tree */
  &:not(.is-open) {
    visibility: hidden;
  }

  &:not(.is-full-height):not(.is-absolute):not(.is-relative) {
    height: calc(var(--visual-viewport-height, 100dvh) - var(--navHeight, 0px));
  }
}
</style>

<style lang="scss">
/* An absolute drawer waits beside its container. A container that only hides it can still be scrolled there by the
   browser, when a field of the drawer takes the focus during the slide; a clipped one cannot be scrolled at all */
:not(body):has(> .drawer.is-absolute) {
  overflow: clip;
}

/* (unlike a hidden one, a clipped flex item would not shrink below its content) */
@layer base {
  :has(> .drawer.is-absolute) {
    min-width: 0;
    min-height: 0;
  }
}
</style>
