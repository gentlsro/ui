<script setup lang="ts">
// Types
import type { IDialogProps } from './types/dialog-props.type'

// Functions
import { useDialogLayout } from './functions/useDialogLayout'

// Theme
import { dialogTheme } from './dialog.theme'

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
      return 'opacity-0 origin-top -translate-y-4'
    case 'bottom':
      return 'opacity-0 origin-bottom translate-y-4'
    case 'left':
      return 'opacity-0 origin-left -translate-x-4'
    case 'right':
      return 'opacity-0 origin-right translate-x-4'
    default:
      return 'opacity-0 origin-center scale-95'
  }
})

const {
  contentEl,
  dialogWrapperEl,
  floatingEl,
  triggerAttrs,
  triggerEl,
} = useDialogLayout(modelHandler, props, () => hostAnchor.value?.parentElement)

const panelId = useId()
const triggerProps = computed(() => ({
  ...triggerAttrs,
  'aria-haspopup': 'dialog' as const,
  'aria-expanded': !!model.value,
  'aria-controls': model.value ? panelId : undefined,
}))

function hide(ignorePersistent = true) {
  if (props.persistent && !ignorePersistent) {
    bounce()

    return
  }

  modelHandler.value = false
}

function commitHide() {
  if (model.value) {
    return
  }

  // Before the dialog leaves the page: overlays still open in it move out
  releaseHostDialog()
  debouncedModel.value = false

  emits('hide')
}

// Only a dialog with its overlay locks the page's scroll: without one the page stays usable beside it (a drawer over a
// table whose next row is picked while it is open). Unlocked by what locked it, whatever `noOverlay` is by then.
// `immediate` locks a dialog that mounts open (DialogHost entries, v-if + v-model), so its close
// or unmount does not release the lock another open dialog holds
let hasLockedScroll = false

watch(model, (isOpen, wasOpen) => {
  if (isOpen && !wasOpen && !props.noOverlay) {
    lockDialogBackgroundScroll()
    hasLockedScroll = true
  }

  if (!isOpen && wasOpen && hasLockedScroll) {
    unlockDialogBackgroundScroll()
    hasLockedScroll = false
  }
}, { immediate: true })

onBeforeUnmount(() => {
  if (hasLockedScroll) {
    unlockDialogBackgroundScroll()
  }
})

// We sync the model with the debouncedModel immediately when the value is `true`
// to show the content immediately to trigger the transition
whenever(model, isVisible => {
  zIndex.value = getLastFloatingUIZindex() + 1
  debouncedModel.value = isVisible
}, { immediate: true })

watchEffect(onCleanup => {
  const element = triggerEl.value

  if (debouncedModel.value && element) {
    element.classList.add('is-dialog-active')
    onCleanup(() => element.classList.remove('is-dialog-active'))
  }
})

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
function returnFocus() {
  if (!returnFocusEl) {
    return
  }

  const activeEl = document.activeElement
  const focusLost = !activeEl || activeEl === document.body || !activeEl.isConnected

  if (focusLost && returnFocusEl.isConnected) {
    restoreFocus(returnFocusEl)
  }

  returnFocusEl = null
}

watch(debouncedModel, isOpen => {
  if (!isOpen) {
    returnFocus()
  }
}, { flush: 'post' })

// DialogHost removes the entry on hide, before its post-flush watcher runs.
onUnmounted(returnFocus)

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
  hideable: { type: 'dialog', hide, el: () => dialogWrapperEl.value },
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
  floatingEl.value?.removeAttribute('data-bounce')
})

function bounce() {
  if (props.noBounce) {
    return
  }

  floatingEl.value?.setAttribute('data-bounce', '')
}

// (teleported out of its scope's element: it carries the scope's UI theme itself)
const uiThemeScope = useUIThemeScope()

// Styles
const ui = computed(() => {
  const own = mergedProps.value?.ui
  const theme = dialogTheme({
    position: props.position ?? 'center',
    transition: !props.noTransition,
    dense: !!props.dense,
  })

  return {
    overlay: theme.overlay({ class: own?.overlay }),
    wrapper: theme.wrapper({ class: [uiThemeScope.value?.class, own?.wrapper] }),
    base: theme.base({ class: own?.base }),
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
    v-if="target"
    ref="hostAnchor"
    hidden
  />
  <Teleport
    v-if="debouncedModel"
    to="body"
  >
    <dialog
      :id="$slots.trigger ? panelId : undefined"
      ref="layerEl"
      class="dialog-layer"
      closedby="none"
      :data-modeless="noOverlay || undefined"
      :aria-label="title ? String(title) : undefined"
      :style="{ '--zIndex': zIndex }"
      @cancel="handleCancel"
      @close="handleNativeClose"
    >
      <!-- Overlay ~ the `floating-overlay` class marks it as a part of the
      floating UI layer, which consumes the clicks in the layers below -->
      <div
        v-if="!noOverlay"
        class="floating-overlay"
        data-slot="overlay"
        :data-state="model ? 'open' : 'closed'"
        :style="{
          '--transitionDuration': `${transitionDuration}ms`,
          '--zIndex': zIndex,
        }"
        :class="ui.overlay"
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
          class="dialog__wrapper floating-element"
          data-slot="wrapper"
          :data-state="model ? 'open' : 'closed'"
          :data-position="position ?? 'center'"
          :class="ui.wrapper"
          :style="{
            ...uiThemeScope?.style,
            '--dialogMaxHeight': dialogMaxHeight,
            '--transitionDuration': `${transitionDuration}ms`,
            '--zIndex': zIndex,
          }"
        >
          <!-- Dialog -->
          <div
            ref="floatingEl"
            class="dialog"
            data-slot="dialog"
            :data-transition="!noTransition || undefined"
            :style="{ '--transitionDuration': `${transitionDuration}ms` }"
            :class="ui.base"
            v-bind="$attrs"
          >
            <!-- Header -->
            <slot
              v-if="$slots.title || $slots.header || title"
              name="header"
              :hide="hide"
            >
              <div
                data-slot="header"
                :class="ui.header"
              >
                <!-- Title -->
                <slot
                  v-if="$slots.title || $slots.header || title"
                  name="title"
                  :hide="hide"
                >
                  <h6
                    data-slot="title"
                    :class="ui.title"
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
                  data-slot="close"
                  :ui="{ containerClass: ({ defaults }) => `${defaults.all} ${ui.close}` }"
                  @click="hide()"
                />
              </div>
            </slot>

            <!-- Content -->
            <div
              ref="contentEl"
              data-slot="content"
              :class="ui.content"
            >
              <slot :hide="hide" />
            </div>
          </div>
        </div>
      </Transition>

      <!-- The layers opened in the dialog teleport to its end: without a node of
      its own there, Vue places the leaving content before one already gone -->
      <span hidden />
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
  &[data-modeless] {
    pointer-events: none;
  }
}

// Transition
.v-enter-active,
.v-leave-active {
  pointer-events: none;
  transition-property: opacity, transform, scale, translate;
  transition-timing-function: cubic-bezier(0.16, 1, 0.3, 1);
  transition-duration: var(--transitionDuration);
}

// Bounce (a persistent dialog refusing to close)
[data-slot='dialog'][data-bounce] {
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
