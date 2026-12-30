<script setup lang="ts">
// Parent component should handle `dismiss` event and remove Banner from the DOM

// Types
import type { IBannerProps } from './types/banner-props.type'
import { normalizeClass } from 'vue'

// Constants
import { BANNER_DEFAULT_PROPS } from './constants/banner-default-props.constant'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<IBannerProps>(), {
  ...getComponentProps('banner'),
})

defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'dismiss'): void
}>()

defineExpose({ dismiss })

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('banner', props)
})

// Layout
const counter = toRef(props, 'counter')
const model = defineModel<boolean>({ default: true })

const classes = computed(() => {
  return [
    `banner--${props.variant ?? 'none'}`,
    {
      'is-outlined': props.outlined,
      'is-dismissable': props.dismissable,
      'is-icon-center': props.iconCenter,
    },
  ]
})

// Warnings and errors interrupt a screen reader, the rest waits for its turn. A `role` attribute wins
const role = computed(() => props.variant === 'error' || props.variant === 'warning' ? 'alert' : 'status')

const INTERACTIVE_SELECTOR = 'a, button, input, select, textarea, label, summary, [role="button"], [contenteditable], [tabindex]'

// A link or control inside the banner does its own thing
function handleClick(ev: MouseEvent) {
  const control = (ev.target as Element).closest(INTERACTIVE_SELECTOR)
  const isInside = control !== ev.currentTarget && (ev.currentTarget as Element).contains(control)

  if (!control || !isInside) {
    dismiss()
  }
}

function dismiss() {
  if (props.dismissable) {
    model.value = false
  }
}

// Counter
const counterEl = useTemplateRef<{
  getRootElement: () => HTMLElement | null
}>('counterEl')

function bounce() {
  const element = counterEl.value?.getRootElement()

  if (!element) {
    return
  }

  element.addEventListener('animationend', () => {
    element.classList.remove('bounce')
  }, { once: true })
  element.classList.remove('bounce')
  element.classList.add('bounce')
}

watch(counter, bounce)

// Styles - container
const containerClass = computed(() => {
  return mergedProps.value?.ui?.containerClass?.({
    defaults: BANNER_DEFAULT_PROPS.ui.containerClass({
      variant: props.variant ?? 'none',
      outlined: props.outlined ?? false,
    }),
  })
})

const containerStyle = computed(() => {
  return mergedProps.value?.ui?.containerStyle?.()
})

// Styles - icon
const iconClass = computed(() => {
  return mergedProps.value?.ui?.iconClass?.({
    defaults: BANNER_DEFAULT_PROPS.ui.iconClass({
      variant: props.variant ?? 'none',
    }),
  })
})

const iconStyle = computed(() => {
  return mergedProps.value?.ui?.iconStyle?.()
})

// Styles - label
const labelClass = computed(() => {
  return mergedProps.value?.ui?.labelClass?.({
    defaults: BANNER_DEFAULT_PROPS.ui.labelClass(),
  })
})

const labelStyle = computed(() => {
  return mergedProps.value?.ui?.labelStyle?.()
})

// Styles - badge
const badgeClass = computed(() => {
  return mergedProps.value?.ui?.badgeClass?.({
    defaults: BANNER_DEFAULT_PROPS.ui.badgeClass({
      variant: props.variant ?? 'none',
    }),
  })
})

// (merged over the Badge's own classes, so the banner's colours and corner replace its defaults)
const badgeUi = computed(() => ({ base: normalizeClass(['border-0', badgeClass.value]) }))

const badgeStyle = computed(() => {
  return mergedProps.value?.ui?.badgeStyle?.()
})

// Styles - dismiss
const dismissClass = computed(() => {
  return mergedProps.value?.ui?.dismissClass?.({
    defaults: BANNER_DEFAULT_PROPS.ui.dismissClass(),
  })
})

const dismissStyle = computed(() => {
  return mergedProps.value?.ui?.dismissStyle?.()
})
</script>

<template>
  <Transition
    :css="!noTransition"
    @after-leave="$emit('dismiss')"
  >
    <div
      v-if="model"
      :role
      v-bind="$attrs"
      class="banner group/banner"
      :class="[classes, containerClass]"
      :style="containerStyle"
      @click="handleClick"
    >
      <!-- Icon -->
      <div
        aria-hidden="true"
        :class="iconClass"
        :style="iconStyle"
      />

      <!-- Text -->
      <div
        class="banner-text"
        :class="labelClass"
        :style="labelStyle"
      >
        <slot>
          {{ label }}
        </slot>
      </div>

      <!-- Counter -->
      <Badge
        v-if="counter"
        ref="counterEl"
        inline
        :counter
        :ui="badgeUi"
        :style="badgeStyle"
      />

      <!-- Dismiss -->
      <button
        v-if="dismissable"
        type="button"
        data-slot="dismiss"
        :aria-label="$t('general.close')"
        :class="dismissClass"
        :style="dismissStyle"
        @click.stop="dismiss"
      >
        <span
          class="i-lucide:x size-4"
          aria-hidden="true"
        />
      </button>
    </div>
  </Transition>
</template>

<style lang="scss" scoped>
// Transition
.v-enter-active,
.v-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s cubic-bezier(0.2, 0, 0, 1);
}

.v-enter-from {
  opacity: 0;
  translate: 0 -0.25rem;
  scale: 0.98;
}

.v-leave-to {
  opacity: 0;
  scale: 0.98;
}

// Bounce
.bounce {
  animation: bannerBounce 150ms ease-out 0s 2 alternate;
}

@keyframes bannerBounce {
  0% {
    transform: scale(1);
  }

  100% {
    transform: scale(1.2);
  }
}
</style>
