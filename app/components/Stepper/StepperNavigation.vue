<script setup lang="ts" vapor>
// Types
import type { IStepperSlotProps, IStepperStep } from './composables/useStepperUtils'

// Functions
import { stepperContextKey } from './composables/useStepperUtils'

// Components
import IconRenderer from '../Icon/IconRenderer.vue'

const slots = defineSlots<{
  indicator?: (props: IStepperSlotProps) => any
  label?: (props: IStepperSlotProps) => any
  description?: (props: IStepperSlotProps) => any
}>()

// Layout
// NOTE: The steps are read here and not passed from the `Stepper` as a prop, this component renders after the
// `Stepper`'s default slot, so all steps are registered by then ~ also during SSR and hydration
const stepper = inject(stepperContextKey)!

// Each step's parts carry its state for `data-[state=…]:` classes and selectors outside the component
function getStateAttrs(step: IStepperStep) {
  return {
    'data-state': step.status,
    'data-disabled': step.isDisabled || undefined,
  }
}

function getSlotProps(step: IStepperStep): IStepperSlotProps {
  return { step: step.props, idx: step.idx, status: step.status }
}

function getText(text?: string | (() => string)) {
  return typeof text === 'function' ? text() : text
}

function getIndicatorIcon(step: IStepperStep) {
  if (step.status === 'completed') {
    return stepper.completedIcon.value ?? step.props.icon
  }

  if (step.status === 'error') {
    return stepper.errorIcon.value ?? step.props.icon
  }

  return step.props.icon
}

// Iconify names (`lucide:user`) and UnoCSS icon classes (`i-lucide:user`) render natively ~ like `Btn`
function getResolvedIndicatorIcon(step: IStepperStep) {
  return resolveIconValue(getIndicatorIcon(step))
}

function getLabel(step: IStepperStep) {
  return getText(step.props.label) ?? step.props.name
}

function hasText(step: IStepperStep) {
  return !!(getLabel(step) || step.props.description || slots.label || slots.description)
}

// Styles
const ui = computed(() => {
  const theme = stepper.theme.value
  const own = stepper.ui.value

  return {
    navigation: theme.navigation({ class: own?.navigation }),
    item: theme.item({ class: own?.item }),
    trigger: theme.trigger({ class: own?.trigger }),
    icon: theme.icon({ class: own?.icon }),
    separator: theme.separator({ class: own?.separator }),
    text: theme.text({ class: own?.text }),
  }
})

// The status variants differ per step
const statusUi = computed(() => {
  const theme = stepper.theme.value
  const own = stepper.ui.value

  return Object.fromEntries((['active', 'completed', 'error', 'upcoming'] as const).map(status => [status, {
    indicator: theme.indicator({ status, class: own?.indicator }),
    label: theme.label({ status, class: own?.label }),
    description: theme.description({ status, class: own?.description }),
  }])) as Record<IStepperStep['status'], { indicator: string, label: string, description: string }>
})
</script>

<template>
  <ol
    data-slot="navigation"
    :class="ui.navigation"
  >
    <li
      v-for="step in stepper.steps.value"
      :key="step.id"
      data-slot="item"
      v-bind="getStateAttrs(step)"
      :class="ui.item"
    >
      <button
        type="button"
        data-slot="trigger"
        v-bind="getStateAttrs(step)"
        :class="ui.trigger"
        :disabled="!step.isSelectable"
        :aria-current="step.isActive ? 'step' : undefined"
        @click="stepper.select(step.props.name)"
      >
        <!-- Indicator -->
        <span
          data-slot="indicator"
          v-bind="getStateAttrs(step)"
          :class="statusUi[step.status].indicator"
        >
          <slot
            name="indicator"
            v-bind="getSlotProps(step)"
          >
            <IconRenderer
              v-if="getResolvedIndicatorIcon(step).name"
              :name="getResolvedIndicatorIcon(step).name!"
              data-slot="icon"
              :class="[getResolvedIndicatorIcon(step).classes, ui.icon]"
            />

            <span
              v-else-if="getIndicatorIcon(step)"
              data-slot="icon"
              :class="[getResolvedIndicatorIcon(step).classes, ui.icon]"
            />

            <!-- An element keeps the Vapor hydration anchors of this branch aligned -->
            <span v-else>{{ step.idx + 1 }}</span>
          </slot>
        </span>

        <!-- Label & description -->
        <span
          v-if="hasText(step)"
          data-slot="text"
          :class="ui.text"
        >
          <span
            data-slot="label"
            v-bind="getStateAttrs(step)"
            :class="statusUi[step.status].label"
          >
            <slot
              name="label"
              v-bind="getSlotProps(step)"
            >
              {{ getLabel(step) }}
            </slot>
          </span>

          <span
            v-if="step.props.description || slots.description"
            data-slot="description"
            v-bind="getStateAttrs(step)"
            :class="statusUi[step.status].description"
          >
            <slot
              name="description"
              v-bind="getSlotProps(step)"
            >
              {{ getText(step.props.description) }}
            </slot>
          </span>
        </span>
      </button>

      <div
        v-if="!step.isLast"
        data-slot="separator"
        :data-state="step.isPassed ? 'completed' : 'upcoming'"
        :class="ui.separator"
      />
    </li>
  </ol>
</template>
