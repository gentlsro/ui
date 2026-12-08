<script setup lang="ts" vapor>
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
    'width': isCollapsed.value ? '0px' : `${width.value}px`,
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

// Click outside
const drawerEl = useTemplateRef<HTMLElement>('drawerEl')

// The `click` ending a drag (panning, text selection…) must not close the drawer
const { isDragRelease } = useDragRelease()

// Only the topmost layer closes: a menu opened above the drawer closes first
const { wasFloatingAbove } = useFloatingAbovePress(drawerEl)

function handleClickOutside(ev: Event) {
  if (
    !model.value
    || !props.closeOnClickOutside
    || isDragRelease(ev)
    || wasFloatingAbove()
  ) {
    return
  }

  const targetEl = ev.target as HTMLElement

  // A floating UI (menu/dialog) opened on top of the drawer consumes the click,
  // be it its content or the overlay rendered behind it
  const isPartOfFloatingUI = !!targetEl.closest('.floating-element, .floating-overlay')
  const isNotifications = !!targetEl.closest('[data-slot="notifications"]')

  if (isPartOfFloatingUI || isNotifications) {
    return
  }

  model.value = false
}

onClickOutside(drawerEl, handleClickOutside, {
  ignore: props.ignoreClickOutside,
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
  /* `visibility` flips at the end of the slide out (and at the start of the slide in);
     Tailwind 4's `translate-*` slides through `translate` */
  transition:
    opacity ease-out 200ms,
    translate ease-out 200ms,
    transform ease-out 200ms,
    width ease-out 200ms,
    visibility 200ms;

  &.is-no-transition {
    transition: none;
  }

  /* The width follows the pointer while resizing, so it must not transition */
  &.is-resizing {
    transition:
      opacity ease-out 200ms,
      translate ease-out 200ms,
      transform ease-out 200ms,
      visibility 200ms;
  }

  /* A closed drawer is only faded and slid away; hiding it also takes its
     content out of the tab order and the accessibility tree */
  &:not(.is-open) {
    visibility: hidden;
  }

  &:not(.is-full-height):not(.is-absolute):not(.is-relative) {
    height: calc(100% - var(--navHeight, 0px));
  }
}
</style>
