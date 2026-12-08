<script setup lang="ts" vapor>
// Types
import type { IStepProps } from './types/step-props.type'

// Functions
import { stepperContextKey } from './composables/useStepperUtils'

defineOptions({ name: 'Step' })

const props = withDefaults(defineProps<IStepProps>(), {
  ...getComponentProps('step'),
})

defineSlots<{
  default?: (props: { step: IStepProps }) => any
}>()

// Layout
const stepper = inject(stepperContextKey, undefined)
const stepEl = ref<HTMLElement>()
const registration = stepper?.registerStep(props, stepEl)

const isActive = computed(() => registration?.isActive.value ?? true)

onScopeDispose(() => {
  registration?.unregister()
})

// Styles
const stepClass = computed(() => stepper?.theme.value.step({ class: stepper.ui.value?.step }))
</script>

<template>
  <div
    v-show="isActive"
    ref="stepEl"
    data-slot="step"
    :data-state="isActive ? 'active' : 'inactive'"
    :class="stepClass"
  >
    <slot
      v-if="isActive"
      :step="props"
    />
  </div>
</template>
