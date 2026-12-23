<script setup lang="ts">
// Types
import type { ITooltipProps } from './types/tooltip-props.type'

// Theme
import { tooltipTheme } from './tooltip.theme'

// Composables
import { useTooltipHost } from './composables/useTooltipHost'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<ITooltipProps>(), {
  ...getComponentProps('tooltip'),
})

const model = defineModel<boolean>({ default: false })

// Utils
const shared = useTooltipHost()
const { getElement } = useFloatingUIUtils()

const mergedProps = computed(() => {
  return getComponentMergedProps('tooltip', props)
})

// Layout
const hostAnchor = useTemplateRef<HTMLSpanElement>('hostAnchor')
const referenceEl = shallowRef<Element>()
const contentTarget = shared.contentTarget
const isMounted = ref(false)

// Forwarded attributes
const attrs = useAttrs()
const forwardedAttrs = shallowRef({ ...attrs })

// The UI theme where the tooltip is declared: the shared bubble renders in <body>, outside it
const uiThemeScope = useUIThemeScope()

// Trigger ~ the `#trigger` slot binds these to its element (`v-bind="props"`);
// the tooltip opens from it and points at it
const trigger = usePopupTrigger('tooltip')
const bubbleId = useId()

// Shared ownership
const owner = {
  id: bubbleId,
  target: referenceEl,
  props: computed(() => props),
  attrs: forwardedAttrs,
  appearance: computed(() => ({
    ui: mergedProps.value?.ui,
    scopeClass: uiThemeScope.value?.class,
    scopeStyle: uiThemeScope.value?.style,
  })),
  setModel: (value: boolean) => {
    model.value = value
  },
}

const isActive = computed(() => shared.active.value === owner)

const triggerProps = computed(() => ({
  ...trigger.attrs,
  'aria-describedby': isActive.value ? bubbleId : undefined,
}))

// Target listeners
watchEffect(onCleanup => {
  if (!isMounted.value) {
    return
  }

  const parentEl = hostAnchor.value?.parentElement ?? undefined
  // (the host only scopes a selector `referenceTarget`, it is never the trigger itself)
  const target = getElement({ elRef: props.referenceTarget ?? trigger.getEl(), parentEl })

  referenceEl.value = target instanceof Element ? target : undefined

  if (!(target instanceof Element)) {
    return
  }

  const manual = props.manual
  let wasOpenOnPointerDown = false
  // A press hides a hover tooltip until the pointer leaves, so it never covers what the press opened
  let isPressed = false

  const enter = (event: Event) => {
    // Touch has no hover: a tap would leave the bubble open until the next tap elsewhere
    if (props.mode !== 'hover' || isPressed || (event as PointerEvent).pointerType === 'touch') {
      return
    }

    shared.enter(owner)
  }

  const leave = (event: Event) => {
    if (props.mode !== 'hover') {
      return
    }

    // Touch leaves on lift, before the focus that follows a tap
    if ((event as PointerEvent).pointerType !== 'touch') {
      isPressed = false
    }

    if (!target.matches(':focus-visible')) {
      shared.leave(owner)
    }
  }

  const pointerDown = () => {
    wasOpenOnPointerDown = model.value

    if (props.mode === 'hover') {
      isPressed = true
      shared.release(owner)
    }
  }

  const focus = () => {
    // The focus an overlay hands back is not a move to the trigger: after a touch, nothing would close the bubble
    if (!isPressed && !isFocusRestore()) {
      shared.show(owner)
    }
  }
  const click = (event: Event) => {
    if (!(event instanceof MouseEvent) || props.mode !== 'click' || event.detail === 0) {
      return
    }

    if (wasOpenOnPointerDown) {
      shared.release(owner)
    } else {
      shared.show(owner)
    }
  }
  const blur = () => {
    isPressed = false
    shared.release(owner)
  }
  const keydown = (event: Event) => {
    if (!(event instanceof KeyboardEvent)) {
      return
    }

    if (event.key === 'Escape') {
      if (model.value) {
        event.stopPropagation()
        event.preventDefault()
      }
      shared.release(owner)
    } else if (event.key === 'Enter' || event.key === ' ') {
      shared.show(owner)
    }
  }
  // An open bubble takes Escape wherever the focus is, before the layers under it (a click in Safari leaves the
  // trigger unfocused: the Dialog around it would close instead). With the focus on the trigger, `keydown` has it
  const escapeAnywhere = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && model.value && !target.contains(document.activeElement)) {
      keydown(event)
    }
  }
  const clickOutside = (event: Event) => {
    if (event.target instanceof Node && !target.contains(event.target)) {
      shared.release(owner)
    }
  }

  if (!manual) {
    target.addEventListener('pointerenter', enter)
    target.addEventListener('pointerleave', leave)
    // Capture: a child that stops propagation must not keep the bubble open
    target.addEventListener('pointerdown', pointerDown, true)
    target.addEventListener('focus', focus)
    target.addEventListener('click', click)
    target.addEventListener('blur', blur)
    target.addEventListener('keydown', keydown)
    document.addEventListener('keydown', escapeAnywhere, true)
    document.addEventListener('pointerdown', clickOutside)
  }

  onCleanup(() => {
    target.removeEventListener('pointerenter', enter)
    target.removeEventListener('pointerleave', leave)
    target.removeEventListener('pointerdown', pointerDown, true)
    target.removeEventListener('focus', focus)
    target.removeEventListener('click', click)
    target.removeEventListener('blur', blur)
    target.removeEventListener('keydown', keydown)
    document.removeEventListener('keydown', escapeAnywhere, true)
    document.removeEventListener('pointerdown', clickOutside)

    // Retarget an open bubble in place; only cancel work tied to the old target.
    shared.cancelPending(owner)
  })
}, { flush: 'post' })

// Model synchronization
watch([model, referenceEl], ([open, target]) => {
  if (open && target) {
    if (!isActive.value) {
      shared.show(owner)
    }
  } else {
    shared.release(owner)
  }
}, { flush: 'post' })

// Lifecycle
onMounted(() => {
  isMounted.value = true

  if (import.meta.dev) {
    nextTick(() => {
      if (props.referenceTarget === undefined && !trigger.getEl()) {
        console.warn('[Tooltip] No trigger: render it through the `#trigger` slot or pass `referenceTarget`; the parent element is not the trigger anymore', hostAnchor.value?.parentElement)
      }
    })
  }
})

onUpdated(() => {
  if (!isEqual(forwardedAttrs.value, attrs)) {
    forwardedAttrs.value = { ...attrs }
  }
})

onBeforeUnmount(() => shared.release(owner))

// Styles (the bubble's own parts, `base` and `arrow`, are drawn by the TooltipHost with the side it lands on)
const ui = computed(() => {
  const own = mergedProps.value?.ui
  const theme = tooltipTheme({ withDescription: !!props.content?.description })

  return {
    content: theme.content({ class: own?.content }),
    title: theme.title({ class: own?.title }),
    description: theme.description({ class: own?.description }),
  }
})
</script>

<template>
  <slot
    name="trigger"
    :props="triggerProps"
  />

  <!-- The declaration keeps its own target and slot context; only the bubble is shared. -->
  <span
    ref="hostAnchor"
    hidden
  />

  <Teleport
    v-if="isActive && contentTarget"
    :to="contentTarget"
  >
    <slot
      :content-class="ui.content"
      :title-class="ui.title"
      :description-class="ui.description"
    >
      <div
        v-if="content"
        data-slot="content"
        :class="ui.content"
      >
        <span
          v-if="content.title"
          data-slot="title"
          :class="ui.title"
        >
          {{ content.title }}
        </span>

        <span
          v-if="content.description"
          data-slot="description"
          :class="ui.description"
        >
          {{ content.description }}
        </span>
      </div>
    </slot>
  </Teleport>
</template>
