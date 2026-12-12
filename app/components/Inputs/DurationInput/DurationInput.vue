<script setup lang="ts">
import { mergeProps } from 'vue'
import { MODIFIER_BY_UNIT } from '#layers/utilities/app/composables/useDuration'
import type { DurationUnit } from '#layers/utilities/app/composables/useDuration'

// Types
import type { IInputEmits, IInputExpose } from '../types/input-contract.type'
import type { IDurationInputProps } from './types/duration-input-props.type'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<IDurationInputProps>(), {
  ...getComponentProps('durationInput'),
})

defineEmits<IInputEmits & {
  (e: 'enter', event: KeyboardEvent): void
}>()

// Utils
const { getDuration } = useDuration()

const mergedProps = computed(() => {
  return getComponentMergedProps('durationInput', props)
})

const numberInputProps = computed(() => {
  return omit(props, ['initialDurationUnit', 'allowedUnits'])
})

// Layout
const numberInputEl = useTemplateRef('numberInputEl')
const menuEl = useTemplateRef('menuEl')
const durationUnit = ref<DurationUnit>(props.initialDurationUnit)
const modelOriginal = defineModel<IDurationInputProps['modelValue']>()

const modelByUnit = computed<Record<DurationUnit, number>>(() => {
  const model = isNumeric(modelOriginal.value) ? modelOriginal.value : 0

  return {
    year: getDuration(model, 'year').val,
    month: getDuration(model, 'month').val,
    week: getDuration(model, 'week').val,
    day: getDuration(model, 'day').val,
    hour: getDuration(model, 'hour').val,
    minute: getDuration(model, 'minute').val,
    second: getDuration(model, 'second').val,
    millisecond: getDuration(model, 'millisecond').val,
  }
})

// The number mask truncates to its scale and emits what it shows, so a value
// shown in a coarser unit (31 min as 0.516… h) would be written back as 0.51 h
const fractionDigits = computed(() => {
  return props.fractionDigits ?? getComponentProps('numberInput').fractionDigits
})

/** Rounds to `digits` decimals by shifting the exponent, so `1.005` rounds to `1.01` (`toFixed` gives `1.00`). */
function roundTo(value: number, digits: number) {
  const [mantissa, exponent = '0'] = String(value).split('e')
  const [roundedMantissa, roundedExponent = '0'] = String(Math.round(Number(`${mantissa}e${Number(exponent) + digits}`))).split('e')

  return Number(`${roundedMantissa}e${Number(roundedExponent) - digits}`)
}

const model = computed({
  get() {
    if (props.emptyValue === modelOriginal.value) {
      return props.emptyValue
    }

    const value = modelByUnit.value[durationUnit.value]

    return props.exact || isNil(fractionDigits.value)
      ? value
      : roundTo(value, fractionDigits.value)
  },
  set(val) {
    let duration: IDurationInputProps['modelValue']

    if (typeof val === 'number') {
      duration = val * MODIFIER_BY_UNIT[durationUnit.value]
    } else {
      duration = val
    }

    modelOriginal.value = duration
  },
})

// Units
const units = computed(() => {
  return props.allowedUnits.map(unit => ({
    id: unit,
    label: $t(`general.${unit}`, 2),
    isActive: durationUnit.value === unit,
    handler: () => handleDurationUnitChange(unit),
  }))
})

const unitLabel = computed(() => {
  const count = isNumeric(model.value) ? Math.round(Number(model.value)) : 2

  return $t(`general.${durationUnit.value}`, count).toLowerCase()
})

// The shown value derives from the milliseconds, so a unit switch must not write
// the model: converting there and back adds float noise and emits a change
function handleDurationUnitChange(unit: DurationUnit) {
  durationUnit.value = unit
  menuEl.value?.hide()
}

defineExpose({
  isTouched: () => numberInputEl.value?.isTouched() ?? false,
  clear: shouldFocus => numberInputEl.value?.clear(shouldFocus),
  getInputElement: () => numberInputEl.value?.getInputElement(),
  focus: (alignCursor, preventScroll) => numberInputEl.value?.focus(alignCursor, preventScroll),
  select: () => numberInputEl.value?.select(),
  blur: () => numberInputEl.value?.blur(),
} satisfies IInputExpose)
</script>

<template>
  <NumberInput
    ref="numberInputEl"
    v-bind="mergeProps(numberInputProps, $attrs)"
    v-model="model"
    :ui="mergedProps.ui"
    @focus="$emit('focus')"
    @blur="$emit('blur', $event)"
    @clear="$emit('clear')"
    @enter="$emit('enter', $event)"
  >
    <!-- Label -->
    <template
      v-if="$slots.label"
      #label="labelProps"
    >
      <slot
        name="label"
        v-bind="labelProps"
      />
    </template>

    <!-- Prepend -->
    <template
      v-if="$slots.prepend"
      #prepend="slotProps"
    >
      <slot
        name="prepend"
        v-bind="slotProps"
      />
    </template>

    <!-- Hint -->
    <template
      v-if="$slots.hint"
      #hint
    >
      <slot name="hint" />
    </template>

    <!-- Append -->
    <template #append="slotProps">
      <slot
        name="append"
        v-bind="slotProps"
      />

      <!-- Unit selection -->
      <Menu
        v-if="!readonly && !disabled"
        ref="menuEl"
        cover
        no-transition
        :fit="false"
        :ui="{ content: 'w-35 gap-0.5 p-1' }"
      >
        <template #trigger="{ props: triggerProps }">
          <Btn
            data-slot="unit"
            class="shrink text-ca"
            :label="unitLabel"
            size="xs"
            no-uppercase
            no-bold
            tabindex="-1"
            v-bind="triggerProps"
            @mousedown.stop.prevent
            @click.stop.prevent
          />
        </template>

        <template #default>
          <Btn
            v-for="unit in units"
            :key="unit.id"
            :label="unit.label"
            :aria-pressed="unit.isActive"
            class="aria-[pressed=true]:bg-primary aria-[pressed=true]:text-on-primary"
            size="sm"
            no-bold
            no-uppercase
            @click="unit.handler"
            @mousedown.stop.prevent
          />
        </template>
      </Menu>

      <span
        v-else
        data-slot="unit"
        class="shrink px-1.5 text-xs text-muted"
      >
        {{ unitLabel }}
      </span>
    </template>
  </NumberInput>
</template>
