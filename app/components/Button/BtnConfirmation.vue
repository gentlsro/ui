<script setup lang="ts" vapor>
type IProps = {
  label?: string
  modelValue?: boolean
  mode?: 'labeled' | 'inside'
  position?: 'left' | 'right' | 'top' | 'bottom'
  type?: 'positive' | 'negative'
}

withDefaults(defineProps<IProps>(), {
  mode: 'labeled',
  position: 'left',
  type: 'positive',
})

const model = defineModel<boolean>()
const hidden = ref(false)
let hideTimeout: ReturnType<typeof setTimeout> | undefined
let resetTimeout: ReturnType<typeof setTimeout> | undefined

function clearTimers() {
  clearTimeout(hideTimeout)
  clearTimeout(resetTimeout)
  hideTimeout = undefined
  resetTimeout = undefined
}

onScopeDispose(() => {
  clearTimers()
  hidden.value = false
  model.value = false
})

defineExpose({
  showTemporarily: (onCleanup?: () => void) => {
    clearTimers()
    model.value = true
    hidden.value = false

    hideTimeout = setTimeout(() => {
      hidden.value = true

      resetTimeout = setTimeout(() => {
        model.value = false
        onCleanup?.()
      }, 250)
    }, 2000)
  },
})
</script>

<template>
  <div
    v-if="model && !hidden && mode === 'inside'"
    data-slot="confirmation"
    class="confirmation__inside"
  >
    <Checkmark
      v-if="type === 'positive'"
      class="size-full"
    />

    <Close
      v-else
      class="size-full"
    />
  </div>

  <Transition
    v-else-if="mode === 'labeled'"
    appear
  >
    <span
      v-if="model && !hidden"
      data-slot="confirmation"
      class="confirmation__labeled text-positive-ink"
      :class="`confirmation__labeled--${position}`"
    >
      {{ label }}
    </span>
  </Transition>
</template>

<style lang="scss" scoped>
.confirmation__inside {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0.5rem;
  border-radius: inherit;
  background-color: var(--color-surface);
}

.confirmation__labeled {
  position: absolute;
  z-index: var(--zMax);
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  padding-inline: 0.5rem;
  border-radius: var(--radius-custom, 0.5rem);
  background-color: var(--color-surface);
  font-size: 0.875rem;
  font-weight: 400;
  letter-spacing: 0.025em;
  text-transform: none;
  pointer-events: none;

  &--left {
    top: 0;
    left: -12px;
    translate: -100% 0;
  }

  &--right {
    top: 0;
    right: -12px;
    translate: 100% 0;
  }

  &--top {
    top: -12px;
    translate: 0 -100%;
  }

  &--bottom {
    bottom: -12px;
    translate: 0 100%;
  }

  &--center {
    top: 50%;
    left: 50%;
    translate: -50% -50%;
  }
}

.v-enter-active,
.v-leave-active {
  transition: all 0.25s;
}

// (it slides in from 12px closer to the button)
.v-enter-from,
.v-leave-to {
  opacity: 0;

  &.confirmation__labeled--left {
    left: 12px;
  }

  &.confirmation__labeled--right {
    right: 12px;
  }

  &.confirmation__labeled--top {
    top: 12px;
  }

  &.confirmation__labeled--bottom {
    bottom: 12px;
  }

  &.confirmation__labeled--center {
    scale: 0.5;
  }
}
</style>
