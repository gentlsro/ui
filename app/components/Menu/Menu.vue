<script setup lang="ts" vapor>
// Types
import type { IMenuProps } from './types/menu-props.type'
import type { IMenuEmits } from './types/menu-emits.type'

// Functions
import { useMenu } from './composables/useMenu'
import { useElementMovement } from '../ElementMovement/composables/useElementMovement'

// Theme
import { menuTheme } from './menu.theme'

// Store
import { MENU_INJECTION_KEY, useMenuStore } from './store/menu.store'
import { menuResetUplift, menuUplift } from './functions/menu-uplift'
import { menuGetExposed } from './functions/menu-get-exposed'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<IMenuProps>(), {
  ...getComponentProps('menu'),
})

const emits = defineEmits<IMenuEmits>()

// Init
const hostAnchor = useTemplateRef<HTMLSpanElement>('hostAnchor')

// Trigger ~ the `#trigger` slot binds these to its element (`v-bind="props"`),
// which then opens the menu and anchors it
const trigger = usePopupTrigger('menu')
const panelId = useId()
provideLocal(MENU_INJECTION_KEY, generateUUID())

const mergedProps = computed(() => {
  return getComponentMergedProps('menu', props)
})

// Store
const {
  // Template
  contentEl,
  floatingEl,
  referenceEl,
  triggerEl,
  isReferenceElTransparent,

  // State
  model,
  title,
  referenceElZIndex,
  zIndex,

  // Virtual
  isVirtual,
  virtualConfig,
  virtualDimensions,
} = useMenuStore({ menuProps: props })

const triggerProps = computed(() => ({
  ...trigger.attrs,
  'aria-haspopup': 'dialog' as const,
  'aria-expanded': !!model.value,
  'aria-controls': model.value ? panelId : undefined,
}))

// Utils
const { color } = useTheme()
const menuHeader = useTemplateRef<{ element: HTMLElement | null }>('menuHeader')
const { startMove } = useElementMovement({
  moveHandle: () => menuHeader.value?.element,
  canMove: () => !!isVirtual.value && !!virtualConfig.value?.movable,
  // @ts-expect-error Fuck this
  dimensions: virtualDimensions,
  referenceEl: floatingEl,
})

const {
  // State
  debouncedModel,
  isChangeForced,
  modelHandler,
  calculateVirtualElement,
  hide,
  hideOnEscape,
  commitHide,

  // Floating UI
  arrowStyles,
  floatingStyles,
  menuPlacement,
  update,

  // Template
  transitionClass,
  transitionStyle,
  menuStyle,
  bounce,

  // Refresh
  refreshAnchors,
} = useMenu({
  menuProps: props,
  getHost: () => hostAnchor.value?.parentElement,
  onHide: () => emits('hide'),
  getTriggerSlotEl: trigger.getEl,
})

watch(floatingEl, element => {
  if (element) {
    Object.assign(element, { hide })
  }
}, { flush: 'post' })

function applyUplift() {
  menuUplift({
    zIndex,
    referenceElZIndex,
    isReferenceElTransparent,
    referenceEl,
    color,
    modifiers: {
      overlay: !props.noOverlay,
      uplift: !props.noUplift,
      cover: props.cover,
    },
  })
}

function resetUplift(el?: unknown) {
  menuResetUplift({ referenceEl: el })
}

// A leaving branch no longer updates its bindings, so `data-state` is switched here,
// as soon as the close starts; the element stays until its leave transition ends
function onBeforeLeave(el: Element) {
  el.setAttribute('data-state', 'closed')
  emits('beforeHide')
}

// We sync the model with the debouncedModel immediately when the value is `true`
// to show the content immediately to trigger the transition.
// `immediate` covers menus that mount already open (manual + v-if + v-model).
// The menu renders where its anchor is: inside an open modal dialog (the rest
// of the page is inert under it), else in the body
const layerHost = shallowRef<HTMLElement | 'body'>('body')

useLayerHostFallback(layerHost)

whenever(model, isVisible => {
  if (!debouncedModel.value) {
    layerHost.value = resolveLayerHost(referenceEl.value ?? hostAnchor.value)
  }

  debouncedModel.value = isVisible

  applyUplift()
}, { immediate: true })

watch(referenceEl, (_nextEl, prevEl) => {
  if (!model.value) {
    return
  }

  resetUplift(prevEl)
  applyUplift()
})

const positionTask = useRafTask<void>(() => update())
useResizeObserver(contentEl, () => {
  if (!props.noMove) {
    positionTask.schedule()
  }
})

watch(menuPlacement, placement => {
  emits('update:placement', placement)
})

// Watch the virtual position to update the floating UI
watch(virtualDimensions, () => {
  positionTask.schedule()
}, { deep: true })

// Only a visible, anchored menu needs scroll/resize tracking. Keep it through the leave transition, then release
// the observer and window listeners; editors can mount hundreds of closed menus beside their fields.
const shouldTrackAnchor = computed(() => debouncedModel.value && !props.noMove && !isVirtual.value)

watch(shouldTrackAnchor, (track, _previous, onCleanup) => {
  if (!track) {
    return
  }

  const scope = effectScope()
  scope.run(() => {
    // @ts-expect-error Bad element type
    const { x: pageX, y: pageY } = useElementBounding(referenceEl, { windowResize: true })

    watch([pageX, pageY], () => {
      if (shouldTrackAnchor.value) {
        positionTask.schedule()
      }
    })
  })
  onCleanup(() => scope.stop())
}, { immediate: true })

// Escape and outside presses, in the layer stack every overlay shares
const uiStore = useUIStore()

useLayer({
  el: () => floatingEl.value,
  contains: target => isInsideMenu(target),
  onDismiss: reason => {
    if (!model.value) {
      return
    }

    // Escape forces a persistent menu closed, unless the focus is in an input
    if (reason === 'escape-key') {
      hideOnEscape(!uiStore.isActiveElementInput())

      return
    }

    if (props.persistent) {
      bounce()

      return
    }

    hide()
  },
})

/**
 * Presses that don't count as outside: the body, the `ignoreClickOutside`
 * selectors, and the trigger and reference of an anchored menu (they toggle
 * it themselves). A virtual menu closes on a press on its trigger, so the
 * click opens it again at the new pointer position.
 */
function isInsideMenu(target: Node) {
  if (target === document.body) {
    return true
  }

  const anchors = isVirtual.value ? [] : [triggerEl.value, referenceEl.value]
  const isAnchor = anchors.some(anchor => anchor instanceof Element && anchor.contains(target))

  if (isAnchor) {
    return true
  }

  const element = target instanceof Element ? target : target.parentElement

  return !!props.ignoreClickOutside?.some(selector => element?.closest(selector))
}

defineExpose(menuGetExposed({
  modelHandler,
  isChangeForced,
  refreshAnchors,
  bounce,
  update,
  calculateVirtualElement,
}))

// (teleported out of its scope's element: it carries the scope's UI theme itself)
const uiThemeScope = useUIThemeScope()

// Styles
const ui = computed(() => {
  const own = mergedProps.value?.ui
  const theme = menuTheme({
    placement: menuPlacement.value,
    cover: !!props.cover,
    dense: !!props.dense,
    movable: !!isVirtual.value && !!virtualConfig.value?.movable,
  })

  return {
    base: theme.base({ class: [uiThemeScope.value?.class, own?.base] }),
    overlay: theme.overlay({ class: own?.overlay }),
    arrow: theme.arrow({ class: own?.arrow }),
    header: theme.header({ class: own?.header }),
    title: theme.title({ class: own?.title }),
    close: theme.close({ class: own?.close }),
    content: theme.content({ class: own?.content }),
  }
})
</script>

<template>
  <slot
    name="trigger"
    :props="triggerProps"
  />

  <span
    ref="hostAnchor"
    hidden
  />

  <Teleport
    v-if="debouncedModel"
    :to="layerHost"
  >
    <!-- Overlay -->
    <MenuOverlay
      v-if="!noOverlay"
      :transition-duration
      :class="ui.overlay"
    />

    <Transition
      appear
      :css="!noTransition"
      :enter-from-class="transitionClass"
      :leave-to-class="transitionClass"
      @before-enter="$emit('beforeShow')"
      @before-leave="onBeforeLeave"
      @after-leave="commitHide"
      @after-enter="$emit('show')"
    >
      <div
        v-if="model"
        :id="panelId"
        ref="floatingEl"
        :role="$slots.trigger ? 'dialog' : undefined"
        data-slot="menu"
        data-state="open"
        :data-placement="menuPlacement"
        :data-cover="cover || undefined"
        :data-transition="!noTransition || undefined"
        class="floating-element menu"
        :class="ui.base"
        :style="{ ...transitionStyle, ...uiThemeScope?.style, ...menuStyle, ...floatingStyles }"
        v-bind="$attrs"
      >
        <!-- Arrow -->
        <MenuArrow
          v-if="!noArrow && !isVirtual"
          :class="ui.arrow"
          :style="arrowStyles"
        />

        <!-- Header -->
        <slot
          v-if="$slots.title || $slots.header || title"
          name="header"
          :mousedown="startMove"
          :pointerdown="startMove"
          :hide
        >
          <MenuHeader
            ref="menuHeader"
            :ui
            :no-close
            :hide
          >
            <!-- Title -->
            <template
              v-if="$slots.title"
              #title="titleProps"
            >
              <slot
                name="title"
                v-bind="titleProps"
              />
            </template>
            <template
              v-if="$slots['header-right']"
              #header-right
            >
              <slot name="header-right" />
            </template>
          </MenuHeader>
        </slot>

        <!-- Content -->
        <div
          ref="contentEl"
          data-slot="content"
          :class="ui.content"
        >
          <slot :hide="hide" />
        </div>

        <!-- Resizing -->
        <ElementResize
          v-if="isVirtual && virtualConfig?.resizable"
          v-model:dimensions="virtualDimensions"
        />
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.v-enter-active,
.v-leave-active {
  pointer-events: none;
  transition:
    opacity 0.3s ease,
    transform 0.3s cubic-bezier(0.19, 1, 0.22, 1),
    translate 0.3s cubic-bezier(0.19, 1, 0.22, 1),
    scale 0.3s cubic-bezier(0.19, 1, 0.22, 1);
  transition-duration: var(--transitionDuration);
}

/* Bounce (a persistent menu refusing to close) */
[data-slot='menu'][data-bounce] {
  animation: menu-bounce 100ms ease-in-out 0s 2 alternate forwards;
}

@keyframes menu-bounce {
  0% {
    transform: scale(1);
  }

  100% {
    transform: scale(1.05);
  }
}

/* A Selector's menu as wide as its field joins it: the edge that meets the field is square */
.selector-menu.is-menu-width-matched[data-placement^='top'] {
  border-bottom-left-radius: 0;
  border-bottom-right-radius: 0;
}

.selector-menu.is-menu-width-matched[data-placement^='bottom'] {
  border-top-left-radius: 0;
  border-top-right-radius: 0;
}
</style>
