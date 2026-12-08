<script setup lang="ts" vapor>
// Types
import type { INumberInputProps } from './types/number-input-props.type'

// Functions
import { useNumberStep } from './functions/number-step'

// Theme
import { numberInputStepTheme } from './number-input-step.theme'

const props = defineProps<INumberInputProps>()

// Layout
const model = defineModel<INumberInputProps['modelValue']>()
const modifier = ref<-1 | 1>(1)

const { stepBy } = useNumberStep(model, {
  step: () => props.step,
  min: () => props.min,
  max: () => props.max,
  emptyValue: () => props.emptyValue,
})

// (a press steps once; held past HOLD_DELAY it repeats, so a finger's press is one step)
const HOLD_DELAY = 400
const { pause, resume } = useIntervalFn(() => stepBy(modifier.value), 120, { immediate: false, immediateCallback: true })
let holdTimer: ReturnType<typeof setTimeout> | undefined

function startStep(_: PointerEvent, increment = true) {
  // (a second press before the first ends, a second finger, takes over from it)
  stopStep()
  modifier.value = increment ? 1 : -1

  window.addEventListener('pointercancel', stopStep)
  window.addEventListener('pointerup', stopStep)
  window.addEventListener('mouseup', stopStep)
  window.addEventListener('touchend', stopStep)
  window.addEventListener('touchmove', stopStep)
  window.addEventListener('touchcancel', stopStep)
  stepBy(modifier.value)
  holdTimer = setTimeout(resume, HOLD_DELAY)
}

/** A click with no press before it (a screen reader's activation) steps once */
function handleClick(event: MouseEvent, increment: boolean) {
  if (event.detail === 0) {
    stepBy(increment ? 1 : -1)
  }
}

function stopStep() {
  clearTimeout(holdTimer)
  pause()
  if (import.meta.server) {
    return
  }

  window.removeEventListener('pointercancel', stopStep)
  window.removeEventListener('pointerup', stopStep)
  window.removeEventListener('mouseup', stopStep)
  window.removeEventListener('touchend', stopStep)
  window.removeEventListener('touchmove', stopStep)
  window.removeEventListener('touchcancel', stopStep)
}

// A held button can disappear before a release event reaches the window.
onScopeDispose(stopStep)

// Styles
const ui = computed(() => numberInputStepTheme({ size: props.size }))
</script>

<template>
  <!-- (on a touch screen the step is − and + side by side, each a finger wide: a media query, so the server's HTML
       matches) -->
  <div
    data-slot="step"
    class="number-input__step"
    :class="ui.base()"
  >
    <Btn
      tabindex="-1"
      size="auto"
      color="ca"
      no-hover-effect
      class="number-input__step-btn"
      :class="ui.button()"
      data-slot="increment"
      data-testid="number-input-increment"
      :name="$t('general.increase')"
      :aria-label="$t('general.increase')"
      @pointerdown="startStep($event, true)"
      @mousedown.stop.prevent
      @click.stop.prevent="handleClick($event, true)"
    >
      <template #icon>
        <div
          class="btn-icon i-bi:caret-up-fill"
          :class="ui.caret()"
        />
        <div
          class="btn-icon i-bi:plus-lg"
          :class="ui.touchIcon()"
        />
      </template>
    </Btn>
    <Btn
      tabindex="-1"
      size="auto"
      color="ca"
      no-hover-effect
      class="number-input__step-btn"
      :class="ui.button()"
      data-slot="decrement"
      data-testid="number-input-decrement"
      :name="$t('general.decrease')"
      :aria-label="$t('general.decrease')"
      @pointerdown="startStep($event, false)"
      @mousedown.stop.prevent
      @click.stop.prevent="handleClick($event, false)"
    >
      <template #icon>
        <div
          class="btn-icon i-bi:caret-up-fill rotate-180"
          :class="ui.caret()"
        />
        <div
          class="btn-icon i-bi:dash-lg"
          :class="ui.touchIcon()"
        />
      </template>
    </Btn>
  </div>
</template>
