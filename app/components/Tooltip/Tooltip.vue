<script setup lang="ts" vapor>
// Types
import type { ITooltipProps } from './types/tooltip-props.type'

// Constants
import { TOOLTIP_DEFAULT_PROPS } from './constants/tooltip-default-props.constant'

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
    containerClass: [uiThemeScope.value?.class, containerClass.value],
    containerStyle: uiThemeScope.value ? { ...uiThemeScope.value.style, ...containerStyle.value } : containerStyle.value,
    arrowClass: arrowClass.value,
    arrowStyle: arrowStyle.value,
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
  const target = getElement({ elRef: props.referenceTarget ?? trigger.getEl() ?? parentEl, parentEl })

  referenceEl.value = target instanceof Element ? target : undefined

  if (!(target instanceof Element)) {
    return
  }

  target.classList.add('has-tooltip')
  const manual = props.manual
  let wasOpenOnPointerDown = false

  const enter = () => {
    if (props.mode !== 'hover') {
      return
    }

    target.classList.add('tooltip-hovered')
    shared.enter(owner)
  }

  const leave = () => {
    if (props.mode !== 'hover') {
      return
    }

    target.classList.remove('tooltip-hovered')

    if (!target.matches(':focus-visible')) {
      shared.leave(owner)
    }
  }

  const pointerDown = () => {
    wasOpenOnPointerDown = model.value
  }

  const focus = () => shared.show(owner)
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
  const blur = () => shared.release(owner)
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
  const clickOutside = (event: Event) => {
    if (event.target instanceof Node && !target.contains(event.target)) {
      shared.release(owner)
    }
  }

  if (!manual) {
    target.addEventListener('mouseenter', enter)
    target.addEventListener('mouseleave', leave)
    target.addEventListener('pointerdown', pointerDown)
    target.addEventListener('focus', focus)
    target.addEventListener('click', click)
    target.addEventListener('blur', blur)
    target.addEventListener('keydown', keydown)
    document.addEventListener('pointerdown', clickOutside)
  }

  onCleanup(() => {
    target.removeEventListener('mouseenter', enter)
    target.removeEventListener('mouseleave', leave)
    target.removeEventListener('pointerdown', pointerDown)
    target.removeEventListener('focus', focus)
    target.removeEventListener('click', click)
    target.removeEventListener('blur', blur)
    target.removeEventListener('keydown', keydown)
    document.removeEventListener('pointerdown', clickOutside)
    target.classList.remove('has-tooltip', 'tooltip-hovered')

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
})

onUpdated(() => {
  if (!isEqual(forwardedAttrs.value, attrs)) {
    forwardedAttrs.value = { ...attrs }
  }
})

onBeforeUnmount(() => shared.release(owner))

// Styles - container
const containerClass = computed(() => {
  return mergedProps.value?.ui?.containerClass?.({
    defaults: TOOLTIP_DEFAULT_PROPS.ui.containerClass(),
  })
})

const containerStyle = computed(() => {
  return mergedProps.value?.ui?.containerStyle?.()
})

// Styles - content
const contentClass = computed(() => {
  return mergedProps.value?.ui?.contentClass?.({
    defaults: TOOLTIP_DEFAULT_PROPS.ui.contentClass(),
  })
})

const contentStyle = computed(() => {
  return mergedProps.value?.ui?.contentStyle?.()
})

// Styles - title
const titleClass = computed(() => {
  return mergedProps.value?.ui?.titleClass?.({
    defaults: TOOLTIP_DEFAULT_PROPS.ui.titleClass(),
  })
})

const titleStyle = computed(() => {
  return mergedProps.value?.ui?.titleStyle?.()
})

// Styles - description
const descriptionClass = computed(() => {
  return mergedProps.value?.ui?.descriptionClass?.({
    defaults: TOOLTIP_DEFAULT_PROPS.ui.descriptionClass(),
  })
})

const descriptionStyle = computed(() => {
  return mergedProps.value?.ui?.descriptionStyle?.()
})

// Styles - arrow
const arrowClass = computed(() => {
  return mergedProps.value?.ui?.arrowClass?.({
    defaults: TOOLTIP_DEFAULT_PROPS.ui.arrowClass(),
  })
})

const arrowStyle = computed(() => {
  return mergedProps.value?.ui?.arrowStyle?.()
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
      :content-class
      :content-style
      :description-class
      :description-style
      :title-class
      :title-style
    >
      <div
        v-if="content"
        class="tooltip__content"
        :class="contentClass"
        :style="contentStyle"
      >
        <span
          v-if="content.title"
          class="tooltip__content-title"
          :class="titleClass"
          :style="titleStyle"
        >
          {{ content.title }}
        </span>

        <span
          v-if="content.description"
          class="tooltip__content-description"
          :class="descriptionClass"
          :style="descriptionStyle"
        >
          {{ content.description }}
        </span>
      </div>
    </slot>
  </Teleport>
</template>
