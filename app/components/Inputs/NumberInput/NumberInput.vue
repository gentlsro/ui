<script setup lang="ts">
import { mergeProps } from 'vue'
import { MaskedNumber } from 'imask'

// Types
import type { IInputEmits } from '../types/input-contract.type'
import type { INumberInputExpose } from './types/number-input-expose.type'
import type { INumberInputProps } from './types/number-input-props.type'

// Functions
import { useInputUtils } from '../functions/useInputUtils'
import { MaskedExactNumber } from './functions/masked-exact-number'
import { useInputValidationUtils } from '../functions/useInputValidationUtils'
import { useNumberStep } from './functions/number-step'

// Theme
import { cn } from '../../../theme/tv'
import { inputAddonClass } from '../../InputWrapper/input-wrapper.theme'
import { NUMBER_STEP_ADDON } from './number-input-step.theme'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<INumberInputProps>(), {
  ...getComponentProps('numberInput'),
})

const emits = defineEmits<IInputEmits & {
  (e: 'update:modelValue', val?: number | undefined | null): void
  (e: 'enter', event: KeyboardEvent): void
}>()

// Utils
const { separators, parseNumber } = useNumber()

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('numberInput', props)
})

// Mask
const mask = computed<MaskedNumber>(() => {
  // `exact`: the number as written in data (JSON), not rounded or grouped
  if (props.exact && !props.mask) {
    return new MaskedExactNumber({ min: props.min, max: props.max }) as unknown as MaskedNumber
  }

  let mask = new MaskedNumber({
    thousandsSeparator: props.noGrouping
      ? ''
      : separators.value.thousandSeparator,
    radix: separators.value.decimalSeparator,
    // A group separator typed as displayed must not become the decimal point.
    mapToRadix: ['.', ','].filter(char => char !== separators.value.thousandSeparator),
    scale: props.fractionDigits,
    mask: Number,
    min: props.min,
    max: props.max,
    format: (value: any) => {
      if (isNil(value)) {
        return ''
      }

      return MaskedNumber.DEFAULTS.format(value)
    },
  })

  if (props.mask) {
    mask = props.mask as MaskedNumber
  }

  return props.formatMask?.({
    mask,
    props: { ...props, ...mergedProps.value },
  }) ?? mask
})

const {
  el,
  inputId,
  model,
  originalModel,
  masked,
  wrapperProps,
  hasNoValue,
  hasClearableBtn,
  label,
  isTouched,
  isBlurred,
  focus,
  select,
  blur,
  clear,
  getInputElement,
  handleClick,
  handleFocus,
  handleMouseDown,
  handleBlur,
  handleKeydown,
} = useInputUtils({
  emit: emits,
  props,
  maskRef: mask,
  preventFocusOnTouch: props.preventFocusOnTouch,
})

// Validation
const { path } = useInputValidationUtils(props)

// Layout
const readonly = toRef(props, 'readonly')

// A cell leaves out the step buttons and the step keys (its arrows move between cells)
const hasStep = computed(() => {
  return !!props.step && props.variant !== 'cell' && !readonly.value && !props.disabled
})

// Spinbutton: Up and Down step the value as the buttons do, and assistive tech reads the value and its bounds
const { handleStepKey } = useNumberStep(originalModel, {
  step: () => props.step,
  min: () => props.min,
  max: () => props.max,
  emptyValue: () => props.emptyValue,
})

function handleInputKeydown(ev: KeyboardEvent) {
  if (hasStep.value && handleStepKey(ev)) {
    return
  }

  handleKeydown(ev)
}

const spinbuttonProps = computed(() => {
  const value = Number(model.value)
  const hasValue = !isNil(model.value) && model.value !== '' && Number.isFinite(value)

  return {
    'role': 'spinbutton',
    'aria-valuenow': hasValue ? value : undefined,
    'aria-valuetext': hasValue ? masked.value : undefined,
    'aria-valuemin': Number.isFinite(props.min) ? props.min : undefined,
    'aria-valuemax': Number.isFinite(props.max) ? props.max : undefined,
  }
})

// Styles - append
const addonClass = computed(() => cn(inputAddonClass(mergedProps.value.ui), hasStep.value && NUMBER_STEP_ADDON))

function handlePaste(ev: ClipboardEvent) {
  const pastedText = ev.clipboardData?.getData('text')

  // Text without a digit is not a number: `parseNumber` would read it as 0
  if (props.readonly || props.disabled || !pastedText || !/\d/.test(pastedText)) {
    return
  }

  const parsedValue = props.exact ? parseExactNumber(pastedText) : parseNumber(pastedText)

  if (!isNil(parsedValue)) {
    model.value = parsedValue
  }
}

function parseExactNumber(text?: string) {
  const value = Number(text?.trim().replace(',', '.'))

  return text?.trim() && Number.isFinite(value) ? value : undefined
}

defineExpose({
  isTouched: () => isTouched.value,
  focus,
  select,
  blur,
  clear,
  getInputElement,
} satisfies INumberInputExpose)
</script>

<template>
  <InputWrapper
    v-bind="mergeProps(wrapperProps, $attrs)"
    :id="inputId"
    :data-focused="!isBlurred || undefined"
    :has-content="!hasNoValue"
    :ui="mergedProps.ui"
    .focus="focus"
    @mousedown="handleMouseDown"
    @click="handleClick"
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
      #prepend
    >
      <slot
        name="prepend"
        :clear="clear"
        :focus="focus"
      />
    </template>

    <template #default="{ inputClass, ariaProps }">
      <input
        :id="inputId"
        ref="el"
        :value="masked"
        :inputmode="exact || fractionDigits !== 0 ? 'decimal' : 'numeric'"
        :placeholder="placeholder"
        :readonly="readonly"
        :disabled="disabled"
        :name="name || path || label || placeholder"
        class="flex-1"
        :class="inputClass"
        v-bind="{ ...ariaProps, ...spinbuttonProps, ...inputProps }"
        @focus="handleFocus"
        @blur="handleBlur"
        @keydown="handleInputKeydown"
        @paste.stop.prevent="handlePaste"
        @keypress.enter="$emit('enter', $event)"
      >
    </template>

    <!-- Hint -->
    <template
      v-if="$slots.hint"
      #hint
    >
      <slot name="hint" />
    </template>

    <!-- Append -->
    <template
      v-if="$slots.append || hasClearableBtn || hasStep"
      #append
    >
      <div
        data-slot="addon"
        :class="addonClass"
        data-cy="offset-buttons"
      >
        <slot
          name="append"
          :clear="clear"
          :focus="focus"
        />

        <!-- Step -->
        <NumberInputStep
          v-if="hasStep"
          v-bind="props"
          v-model="originalModel"
        />

        <InputClearBtn
          v-if="hasClearableBtn"
          :clear-confirmation
          :size
          @clear="clear()"
        />
      </div>
    </template>
  </InputWrapper>
</template>
