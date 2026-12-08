<script setup lang="ts" vapor>
// Types
import type { IStepperProps } from './types/stepper-props.type'
import type { IStepperSlotProps } from './composables/useStepperUtils'

// Functions
import { stepperContextKey, useStepperUtils } from './composables/useStepperUtils'

// Theme
import { stepperTheme } from './stepper.theme'

const props = withDefaults(defineProps<IStepperProps>(), {
  ...getComponentProps('stepper'),
})

defineSlots<{
  default?: () => any
  indicator?: (props: IStepperSlotProps) => any
  label?: (props: IStepperSlotProps) => any
  description?: (props: IStepperSlotProps) => any
}>()

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('stepper', props)
})

const layout = computed(() => {
  if (props.orientation === 'vertical') {
    return 'vertical'
  }

  return props.labelPlacement === 'bottom' ? 'horizontalBottom' : 'horizontal'
})

// Styles
const theme = computed(() => stepperTheme({ layout: layout.value, size: props.size ?? 'md' }))

const ui = computed(() => {
  const own = mergedProps.value?.ui

  return {
    base: theme.value.base({ class: own?.base }),
    panels: theme.value.panels({ class: own?.panels }),
  }
})

// Layout
const sourceModel = defineModel<string>()
const stepper = useStepperUtils(props, sourceModel)
const panelsEl = ref<HTMLElement>()

provide(stepperContextKey, {
  registerStep: stepper.registerStep,
  select: stepper.select,
  steps: stepper.steps,
  ui: computed(() => mergedProps.value.ui),
  theme,
  completedIcon: computed(() => props.completedIcon),
  errorIcon: computed(() => props.errorIcon),
})

useMutationObserver(panelsEl, stepper.handleMutations, { childList: true, subtree: true })
onMounted(stepper.syncOrder)

defineExpose({
  next: stepper.next,
  prev: stepper.prev,
  hasNext: stepper.hasNext,
  hasPrev: stepper.hasPrev,
})
</script>

<template>
  <div
    data-slot="stepper"
    :data-layout="layout"
    :class="ui.base"
  >
    <!-- The steps register before the navigation renders, also during SSR and hydration -->
    <div
      ref="panelsEl"
      data-slot="panels"
      :class="ui.panels"
    >
      <slot />
    </div>

    <!-- Nothing here may read the steps, only `StepperNavigation` (rendered after them) does -->
    <StepperNavigation>
      <template
        v-if="$slots.indicator"
        #indicator="slotProps"
      >
        <slot
          name="indicator"
          v-bind="slotProps"
        />
      </template>

      <template
        v-if="$slots.label"
        #label="slotProps"
      >
        <slot
          name="label"
          v-bind="slotProps"
        />
      </template>

      <template
        v-if="$slots.description"
        #description="slotProps"
      >
        <slot
          name="description"
          v-bind="slotProps"
        />
      </template>
    </StepperNavigation>
  </div>
</template>

