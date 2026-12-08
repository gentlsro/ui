<script setup lang="ts" vapor>
// Types
import type { IRadioGroupProps } from './types/radio-group-props.type'

// Provide
import { radioGroupKey } from './provide/radio-group.provide'

// Theme
import { radioGroupTheme } from './radio.theme'

const props = withDefaults(defineProps<IRadioGroupProps>(), {
  orientation: 'vertical',
})

const model = defineModel<any>()

// Radios register in setup, so in document order, on the server too: the first enabled one is the Tab stop while
// nothing is selected
const radios = shallowReactive<{ val: () => any, disabled: () => boolean }[]>([])
const generatedName = useId()

function isSelected(val: any) {
  return props.comparatorFn?.(model.value, val) ?? model.value === val
}

const tabStop = computed(() => {
  const enabled = radios.filter(radio => !props.disabled && !radio.disabled())
  const selected = enabled.find(radio => isSelected(radio.val()))

  return (selected ?? enabled[0])?.val()
})

provide(radioGroupKey, {
  model: computed(() => model.value),
  name: computed(() => props.name ?? generatedName),
  disabled: computed(() => !!props.disabled),
  size: computed(() => props.size),
  color: computed(() => props.color),
  comparatorFn: computed(() => props.comparatorFn),
  tabStop,
  select: val => {
    model.value = val
  },
  register: radio => {
    radios.push(radio)

    return () => {
      const index = radios.indexOf(radio)

      if (index !== -1) {
        radios.splice(index, 1)
      }
    }
  },
})
</script>

<template>
  <div
    role="radiogroup"
    :aria-label="label"
    :aria-disabled="disabled || undefined"
    :aria-orientation="orientation"
    data-slot="radio-group"
    :data-orientation="orientation"
    :data-disabled="disabled || undefined"
    :class="radioGroupTheme({ orientation })"
  >
    <slot />
  </div>
</template>
