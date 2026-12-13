<script setup lang="ts">
import { bindRepeat } from '@ui-sdk/core'

// Types
import type { INumberInputProps } from './types/number-input-props.type'

// Functions
import { useNumberStep } from './functions/number-step'

// Theme
import { numberInputStepTheme } from './number-input-step.theme'

const props = defineProps<INumberInputProps>()

// Layout
const model = defineModel<INumberInputProps['modelValue']>()

const { stepBy } = useNumberStep(model, {
  step: () => props.step,
  min: () => props.min,
  max: () => props.max,
  emptyValue: () => props.emptyValue,
})

// A press steps once and repeats while held; a finger steps on release, so a scroll starting on a button never
// steps, and a click with no press behind it (a screen reader's activation) steps once
const rootEl = useTemplateRef<HTMLElement>('rootEl')
const unbinds: (() => void)[] = []

onMounted(() => {
  const buttons = [['increment', 1], ['decrement', -1]] as const

  for (const [slot, modifier] of buttons) {
    const button = rootEl.value?.querySelector<HTMLElement>(`[data-slot="${slot}"]`)

    if (button) {
      unbinds.push(bindRepeat(button, { delay: 400, repeat: 120, onStep: () => stepBy(modifier) }))
    }
  }
})

onBeforeUnmount(() => unbinds.forEach(unbind => unbind()))

// Styles
const ui = computed(() => numberInputStepTheme({ size: props.size }))
</script>

<template>
  <!-- (on a touch screen the step is − and + side by side, each a finger wide: a media query, so the server's HTML
       matches) -->
  <div
    ref="rootEl"
    data-slot="step"
    class="number-input__step"
    :class="ui.base()"
  >
    <Btn
      no-press-effect
      tabindex="-1"
      size="auto"
      no-hover-effect
      class="number-input__step-btn text-muted"
      :class="ui.button()"
      data-slot="increment"
      data-testid="number-input-increment"
      :name="$t('general.increase')"
      :aria-label="$t('general.increase')"
      @mousedown.stop.prevent
      @click.stop
    >
      <template #icon>
        <span
          class="i-material-symbols:arrow-drop-up-rounded"
          :class="ui.caret()"
          aria-hidden="true"
        />
        <span
          class="i-lucide:plus"
          :class="ui.touch()"
          aria-hidden="true"
        />
      </template>
    </Btn>
    <Btn
      no-press-effect
      tabindex="-1"
      size="auto"
      no-hover-effect
      class="number-input__step-btn text-muted"
      :class="ui.button()"
      data-slot="decrement"
      data-testid="number-input-decrement"
      :name="$t('general.decrease')"
      :aria-label="$t('general.decrease')"
      @mousedown.stop.prevent
      @click.stop
    >
      <template #icon>
        <span
          class="i-material-symbols:arrow-drop-down-rounded"
          :class="ui.caret()"
          aria-hidden="true"
        />
        <span
          class="i-lucide:minus"
          :class="ui.touch()"
          aria-hidden="true"
        />
      </template>
    </Btn>
  </div>
</template>
