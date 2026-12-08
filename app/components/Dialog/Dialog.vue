<script setup lang="ts" vapor>
// Types
import type { IDialogProps } from './types/dialog-props.type'

// Functions
import { useDialogLayout } from './functions/useDialogLayout'

// Constants
import { DIALOG_DEFAULT_PROPS } from './constants/dialog-default-props.constant'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<IDialogProps>(), {
  ...getComponentProps('dialog'),
})

const emits = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'hide' | 'show' | 'beforeHide' | 'beforeShow'): void
}>()

defineExpose({
  isOpen: computed(() => model.value),
  show: () => (modelHandler.value = true),
  hide: (force?: boolean) => {
    isChangeForced.value = !!force
    modelHandler.value = false
  },
  toggle: () => (modelHandler.value = !modelHandler.value),
  getFloatingEl: () => floatingEl.value,
})

// Utils
const { getLastFloatingUIZindex } = useFloatingUIUtils()

const mergedProps = computed(() => {
  return getComponentMergedProps('dialog', props)
})

// Layout
const hostAnchor = useTemplateRef<HTMLSpanElement>('hostAnchor')
const layerEl = useTemplateRef<HTMLDialogElement>('layerEl')
const model = defineModel<boolean>({ default: false })
const isChangeForced = ref(false)
const debouncedModel = ref(model.value)
const zIndex = ref(0)

const title = computed(() => {
  if (typeof props.title === 'function') {
    return props.title()
  }

  return props.title
})

const modelHandler = computed({
  get: () => model.value,
  set: async val => {
    let shouldContinue = true

    if (!val && !isChangeForced.value) {
      shouldContinue = (await props.beforeHideFnc?.()) ?? true
    }

    if (shouldContinue) {
      model.value = val
    } else {
      bounce()
    }

    isChangeForced.value = false
  },
})

const dialogMaxHeight = computed(() => {
  return typeof props.maxHeight === 'number'
    ? `${props.maxHeight}px`
    : props.maxHeight
})

const transitionClass = computed(() => {
  if (props.transitionClass) {
    return props.transitionClass
  }

  switch (props.position) {
    case 'top':
      return 'opacity-0 transform-origin-top translate-y--10'
    case 'bottom':
      return 'opacity-0 transform-origin-bottom translate-y-10'
    case 'left':
      return 'opacity-0 transform-origin-left translate-x--10'
    case 'right':
      return 'opacity-0 transform-origin-right translate-x-10'
    default:
      return 'opacity-0 transform-origin-center scale-60'
  }
})

const {
  contentEl,
  dialogWrapperEl,
  floatingEl,
  triggerEl,
} = useDialogLayout(modelHandler, props, () => hostAnchor.value?.parentElement)

function hide(ignorePersistent = true) {
  if (props.persistent && !ignorePersistent) {
    bounce()

    return
  }

  modelHandler.value = false
}

watch(dialogWrapperEl, element => {
  if (element) {
    Object.assign(element, { hide })
  }
}, { flush: 'post' })

function commitHide() {
  if (model.value) {
    return
  }

  // Before the dialog leaves the page: overlays still open in it move out
  releaseHostDialog()
  debouncedModel.value = false

  triggerEl.value?.classList.remove('is-dialog-active')
  emits('hide')
}

// `immediate` locks a dialog that mounts open (DialogHost entries, v-if + v-model), so its close
// or unmount does not release the lock another open dialog holds
watch(model, (isOpen, wasOpen) => {
  if (isOpen && !wasOpen) {
    lockDialogBackgroundScroll()
  }

  if (!isOpen && wasOpen) {
    unlockDialogBackgroundScroll()
  }
}, { immediate: true })

onBeforeUnmount(() => {
  if (model.value) {
    unlockDialogBackgroundScroll()
  }
})

// We sync the model with the debouncedModel immediately when the value is `true`
// to show the content immediately to trigger the transition
whenever(model, isVisible => {
  zIndex.value = getLastFloatingUIZindex() + 1
  debouncedModel.value = isVisible

  triggerEl.value?.classList.add('is-dialog-active')
}, { immediate: true })

// Escape and outside presses, in the layer stack every overlay shares
const uiStore = useUIStore()

/**
 * The dialog renders in a native modal `<dialog>`: the browser puts it in the
 * top layer, traps the focus in it and makes the rest of the page inert. It
 * opens on mount (never on the server, so no `open` attribute is rendered) and
 * stays open through the leave transition; removing it closes it.
 */
let returnFocusEl: HTMLElement | null = null
let unregisterModal: (() => void) | undefined

function releaseModal() {
  unregisterModal?.()
  unregisterModal = undefined
}

function openLayer(element: HTMLDialogElement) {
  if (element.open) {
    return
  }

  const activeEl = document.activeElement

  returnFocusEl = activeEl instanceof HTMLElement && activeEl !== document.body
    ? activeEl
    : null

  // The browser would move the focus back to it by itself on `close()`, in
  // the middle of the hide. Blurred first, the dialog leaves that to us: the
  // focus goes back after the leave transition, unless something took it.
  returnFocusEl?.blur()

  // Without an overlay the page stays usable, as before: a non-modal dialog
  if (props.noOverlay) {
    element.show()

    return
  }

  element.showModal()
  releaseModal()
  unregisterModal = registerModal(element)
}

let unregisterHostDialog: (() => void) | undefined

function releaseHostDialog() {
  unregisterHostDialog?.()
  unregisterHostDialog = undefined
}

/**
 * The dialog box renders once the `<dialog>` is on the page, so it plays its
 * enter transition from there: a nested `appear` transition sends Vapor into
 * an update loop (Vue 3.6.0-rc.17). A dialog open at the first render is in
 * the server HTML and hydrates as it is.
 */
const isLayerMounted = ref(import.meta.server || (model.value && !!useNuxtApp().isHydrating))

watch(layerEl, (element, _prevElement, onCleanup) => {
  if (!element) {
    return
  }

  unregisterHostDialog = registerHostDialog(element)
  isLayerMounted.value = true
  onCleanup(() => {
    isLayerMounted.value = false
    releaseHostDialog()
  })

  if (!model.value) {
    return
  }

  openLayer(element)
  onCleanup(releaseModal)
}, { flush: 'post' })

/**
 * As the dialog starts to hide, the page under it becomes usable again (before
 * the leave transition and the `beforeHide` handlers, which may move the focus
 * back to the page). The closed `<dialog>` stays visible through the leave
 * transition: its own `display: block` keeps it on screen.
 */
watch(model, isOpen => {
  const element = layerEl.value

  if (!element) {
    return
  }

  if (isOpen) {
    openLayer(element)

    return
  }

  if (!element.open) {
    return
  }

  releaseModal()
  element.close()
}, { flush: 'pre' })

// WebKit does not move the focus back when an open modal dialog is removed
watch(debouncedModel, isOpen => {
  if (isOpen || !returnFocusEl) {
    return
  }

  const activeEl = document.activeElement
  const focusLost = !activeEl || activeEl === document.body || !activeEl.isConnected

  if (focusLost && returnFocusEl.isConnected) {
    returnFocusEl.focus({ preventScroll: true })
  }

  returnFocusEl = null
}, { flush: 'post' })

/**
 * Escape belongs to the layer stack: it reaches the topmost layer, or an input
 * takes it first (to drop its draft) and stops it. `closedby="none"` keeps the
 * browser from closing the dialog on it too; where that attribute is not
 * supported, a close request right after an Escape keydown is ignored.
 */
let escapeAt = -Infinity

useEventListener(
  () => (import.meta.client ? window : undefined),
  'keydown',
  (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      escapeAt = performance.now()
    }
  },
  { capture: true, passive: true },
)

function isEscapeCloseRequest() {
  return performance.now() - escapeAt < 100
}

/**
 * A close request that is not an Escape the layer stack handled, like
 * Android's back gesture where `closedby` is not supported
 */
function handleCancel(event: Event) {
  event.preventDefault()

  if (model.value && !isEscapeCloseRequest()) {
    hide(!uiStore.isActiveElementInput())
  }
}

/**
 * The browser may close the dialog by itself (Chrome does after repeated
 * cancelled close requests). The model decides: open it again, then let a
 * persistent dialog or `beforeHideFnc` keep it open.
 */
function handleNativeClose() {
  const element = layerEl.value

  // The `close` event comes a task later: it is stale when the dialog was
  // closed by the hide and has opened again since
  if (!model.value || !element?.isConnected || element.open) {
    return
  }

  openLayer(element)

  if (!isEscapeCloseRequest()) {
    hide(false)
  }
}

useLayer({
  el: () => floatingEl.value,
  contains: target => isInsideDialog(target),
  onDismiss: reason => {
    if (!model.value) {
      return
    }

    // Escape closes even a persistent dialog, unless the focus is in an input
    if (reason === 'escape-key') {
      hide(!uiStore.isActiveElementInput())

      return
    }

    hide(false)
  },
})

/**
 * Presses that don't count as outside: the body, the trigger and the
 * `ignoreClickOutside` selectors. A press on the wrapper around the dialog
 * box is outside.
 */
function isInsideDialog(target: Node) {
  if (target === document.body) {
    return true
  }

  if (triggerEl.value instanceof Element && triggerEl.value.contains(target)) {
    return true
  }

  const element = target instanceof Element ? target : target.parentElement

  return !!props.ignoreClickOutside?.some(selector => element?.closest(selector))
}

// Animations
useEventListener(floatingEl, 'animationend', () => {
  floatingEl.value?.classList.remove('bounce')
})

function bounce() {
  if (props.noBounce) {
    return
  }

  floatingEl.value?.classList.add('bounce')
}

// Styles - backdrop
const backdropClass = computed(() => {
  return mergedProps.value?.ui?.backdropClass?.({
    defaults: DIALOG_DEFAULT_PROPS.ui.backdropClass(),
  })
})

const backdropStyle = computed(() => {
  return mergedProps.value?.ui?.backdropStyle?.()
})

// Styles - wrapper
const wrapperClass = computed(() => {
  return mergedProps.value?.ui?.wrapperClass?.({
    defaults: DIALOG_DEFAULT_PROPS.ui.wrapperClass(),
  })
})

const wrapperStyle = computed(() => {
  return mergedProps.value?.ui?.wrapperStyle?.()
})

// (teleported to <body>, out of its scope's element: it carries the scope's UI theme itself)
const uiThemeScope = useUIThemeScope()

// Styles - dialog
const dialogClass = computed(() => {
  return mergedProps.value?.ui?.dialogClass?.({
    defaults: DIALOG_DEFAULT_PROPS.ui.dialogClass({
      position: props.position ?? 'center',
    }),
  })
})

const dialogStyle = computed(() => {
  return mergedProps.value?.ui?.dialogStyle?.()
})

// Styles - header
const headerClass = computed(() => {
  return mergedProps.value?.ui?.headerClass?.({
    defaults: DIALOG_DEFAULT_PROPS.ui.headerClass(),
  })
})

const headerStyle = computed(() => {
  return mergedProps.value?.ui?.headerStyle?.()
})

// Styles - title
const titleClass = computed(() => {
  return mergedProps.value?.ui?.titleClass?.({
    defaults: DIALOG_DEFAULT_PROPS.ui.titleClass(),
  })
})

const titleStyle = computed(() => {
  return mergedProps.value?.ui?.titleStyle?.()
})

// Styles - content
const contentClass = computed(() => {
  return mergedProps.value?.ui?.contentClass?.({
    defaults: DIALOG_DEFAULT_PROPS.ui.contentClass(),
  })
})

const contentStyle = computed(() => {
  return mergedProps.value?.ui?.contentStyle?.()
})

// Classes
const contentClasses = computed(() => {
  return {
    'is-dense': props.dense,
  }
})
</script>

<template>
  <span
    ref="hostAnchor"
    hidden
  />
  <Teleport
    v-if="debouncedModel"
    to="body"
  >
    <dialog
      ref="layerEl"
      class="dialog-layer"
      closedby="none"
      :class="{ 'is-modeless': noOverlay }"
      :aria-label="title ? String(title) : undefined"
      :style="{ '--zIndex': zIndex }"
      @cancel="handleCancel"
      @close="handleNativeClose"
    >
      <!-- Overlay ~ the `floating-overlay` class marks it as a part of the
      floating UI layer, which consumes the clicks in the layers below -->
      <div
        v-if="!noOverlay"
        class="backdrop floating-overlay"
        :style="{
          ...backdropStyle,
          '--transitionDuration': `${transitionDuration}ms`,
          '--zIndex': zIndex,
        }"
        :class="[backdropClass, { 'is-active': model }]"
      />

      <Transition
        :css="!noTransition"
        :enter-from-class="transitionClass"
        :leave-to-class="transitionClass"
        :duration="transitionDuration"
        @before-enter="$emit('beforeShow')"
        @before-leave="$emit('beforeHide')"
        @after-leave="commitHide"
        @after-enter="$emit('show')"
      >
        <div
          v-if="model && isLayerMounted"
          ref="dialogWrapperEl"
          class="dialog__wrapper floating-element group/dialog"
          :class="[uiThemeScope?.class, wrapperClass]"
          :data-open="model"
          :position
          :style="{
            ...uiThemeScope?.style,
            ...wrapperStyle,
            '--dialogMaxHeight': dialogMaxHeight,
            '--zIndex': zIndex,
          }"
        >
          <!-- Dialog -->
          <div
            ref="floatingEl"
            class="dialog"
            :style="{
              ...dialogStyle,
              '--transitionDuration': `${transitionDuration}ms`,
            }"
            :class="[
              dialogClass,
              { 'has-transition': !noTransition },
            ]"
            h="120"
            w="100"
            v-bind="$attrs"
          >
            <!-- Header -->
            <slot
              v-if="$slots.title || $slots.header || title"
              name="header"
              :hide="hide"
            >
              <div
                class="dialog__header"
                :class="headerClass"
                :style="headerStyle"
              >
                <!-- Title -->
                <slot
                  v-if="$slots.title || $slots.header || title"
                  name="title"
                  :hide="hide"
                >
                  <h6
                    class="dialog__header-title"
                    :class="titleClass"
                    :style="titleStyle"
                  >
                    {{ title }}
                  </h6>
                </slot>

                <slot name="header-right" />

                <!-- Close button -->
                <Btn
                  v-if="!noClose"
                  preset="CLOSE"
                  :aria-label="$t('general.close')"
                  size="sm"
                  self-start
                  @click="hide()"
                />
              </div>
            </slot>

            <!-- Content -->
            <div
              ref="contentEl"
              class="dialog__content"
              :class="[contentClasses, contentClass]"
              :style="contentStyle"
            >
              <slot :hide="hide" />
            </div>
          </div>
        </div>
      </Transition>
    </dialog>
  </Teleport>
</template>

<style lang="scss" scoped>
// The native modal `<dialog>` only hosts the layer: no box, no backdrop of its
// own. `display: block` keeps it on screen through the leave transition, after
// it has closed.
.dialog-layer {
  position: fixed;
  inset: 0;
  z-index: var(--zIndex);
  display: block;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  overflow: visible;
  border: 0;
  background: transparent;
  color: inherit;

  &::backdrop {
    background: transparent;
  }

  // Presses outside the box reach the page under a dialog without an overlay
  &.is-modeless {
    pointer-events: none;
  }
}

// Transition
.v-enter-active,
.v-leave-active {
  @apply pointer-events-none transition-all;

  transition-timing-function: ease-out;
  transition-duration: var(--transitionDuration);
}

// Bounce
.bounce {
  animation: myBounce 100ms ease-in-out 0s 2 alternate forwards;
}

@keyframes myBounce {
  0% {
    transform: scale(1);
  }

  100% {
    transform: scale(1.05);
  }
}
</style>
