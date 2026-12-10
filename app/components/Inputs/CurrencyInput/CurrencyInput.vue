<script setup lang="ts" vapor>
import { mergeProps } from 'vue'
import { MaskedNumber } from 'imask'

// Types
import type { ICurrencyInputExpose } from './types/currency-input-expose.type'
import type { ICurrencyInputProps } from './types/currency-input-props.type'

// Functions
import { useInputUtils } from '../functions/useInputUtils'
import { useInputValidationUtils } from '../functions/useInputValidationUtils'
import { useNumberStep } from '../NumberInput/functions/number-step'

// Theme
import { cn } from '../../../theme/tv'
import { inputAddonClass } from '../../InputWrapper/input-wrapper.theme'
import { NUMBER_STEP_ADDON } from '../NumberInput/number-input-step.theme'

// Constants
import { CURRENCY_DEFAULT } from '#layers/utilities/app/i18n'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<ICurrencyInputProps>(), {
  ...getComponentProps('currencyInput'),
})

const emits = defineEmits<{
  (e: 'clear'): void
  (e: 'update:modelValue', val?: number | undefined | null): void
  (e: 'focus'): void
  (e: 'blur', ev: FocusEvent): void
}>()

// Utils
const { currentLocale } = useLocale()
const { separators } = useNumber()

const mergedProps = computed(() => {
  return getComponentMergedProps('currencyInput', props)
})

// Mask
const mask = computed<MaskedNumber>(() => {
  return new MaskedNumber({
    thousandsSeparator: props.noGrouping
      ? ''
      : separators.value.thousandSeparator,
    radix: separators.value.decimalSeparator,
    mapToRadix: ['.', ','],
    padFractionalZeros: true,
    scale: props.fractionDigits,
    mask: Number,
    min: props.min ?? Number.MIN_SAFE_INTEGER,
    max: props.max ?? Number.MAX_SAFE_INTEGER,
    format: (value: any) => {
      if (isNil(value)) {
        return ''
      }

      const isValidNumber = isNumeric(value)

      if (!isValidNumber) {
        return ''
      }

      return value.toFixed(props.fractionDigits)
    },
  })
})

// Layout
const readonly = toRef(props, 'readonly')

const {
  el,
  inputId,
  model,
  masked,
  typed,
  setTypedValue,
  wrapperProps,
  hasNoValue,
  hasClearableBtn,
  label,
  isTouched,
  focus,
  select,
  blur,
  clear,
  getInputElement,
  handleClickWrapper,
  handleFocusOrClick,
  handleBlur,
  handleKeydown,
  isBlurred,
} = useInputUtils({
  emit: emits,
  props,
  maskRef: mask,
})

const { path } = useInputValidationUtils(props)

const isEditable = computed(() => !props.readonly && !props.disabled)

// Input handling: typing at the end fills the amount from the cents (3, 0 gives 0.30), as a till does.
// IMask represents both signs of zero as 0 between keystrokes.
let negativeZero = false

// A blur or an emptied field (Backspace, the clear button) starts the next amount afresh
watch([isBlurred, hasNoValue], ([isBlurred, isEmpty]) => {
  if (isBlurred || isEmpty) {
    negativeZero = false
  }
})

function handleBeforeInput(ev: Event) {
  const input = el.value as HTMLInputElement

  if (!input || !(ev instanceof InputEvent)) {
    return
  }

  const isAllSelected = input.value.length > 0
    && input.selectionStart === 0
    && input.selectionEnd === input.value.length
  const isAtEnd = input.selectionStart === input.value.length && input.selectionEnd === input.value.length

  // Editing in the middle of the value keeps the mask's own editing
  if (!isAllSelected && !isAtEnd) {
    negativeZero = false

    return
  }

  const current = isAllSelected || isNil(typed.value) ? 0 : Number(typed.value)
  const scale = 10 ** props.fractionDigits
  const minorUnits = Math.round(Math.abs(current) * scale)
  const sign = current < 0 || (current === 0 && negativeZero) ? -1 : 1

  if (isAllSelected) {
    negativeZero = false
  }

  // Deleting: everything selected empties the field; Backspace at the end drops the last digit and empties the
  // field once no digit is left
  if (!ev.data) {
    if (isAllSelected) {
      setTypedValue(props.emptyValue)
    } else if (ev.inputType === 'deleteContentBackward') {
      const next = Math.trunc(minorUnits / 10)

      setTypedValue(next ? sign * next / scale : props.emptyValue)
    } else {
      return
    }
  } else if (ev.data === '-') {
    negativeZero = current === 0 && !negativeZero
    setTypedValue(-current)
  } else if (ev.data.length > 1 && (isAllSelected || !current || ev.data.startsWith('-'))) {
    // Pasting a whole amount (into an empty or selected field) reads it with the locale's separators
    const amount = ev.data
      .replace(/\s/g, '')
      .split(separators.value.thousandSeparator)
      .join('')
      .replace(separators.value.decimalSeparator, '.')

    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(amount)) {
      return
    }

    setTypedValue(Number(amount))
    negativeZero = amount.startsWith('-') && Number(amount) === 0
  } else if (/^\d+$/.test(ev.data)) {
    // Digits append to the amount in minor units
    const magnitude = Number(`${minorUnits}${ev.data}`) / scale

    setTypedValue(sign * magnitude)
    negativeZero = sign < 0 && magnitude === 0
  } else {
    return
  }

  ev.preventDefault()
  if (!isAllSelected) {
    ev.stopPropagation()
    ev.stopImmediatePropagation()
  }
  nextTick(() => input.setSelectionRange(input.value.length, input.value.length))
}

const currency = computed(() => {
  if (props.noCurrency) {
    return undefined
  }

  if (props.currency || !currentLocale.value) {
    return props.currency ?? CURRENCY_DEFAULT
  }

  return new Intl.NumberFormat(
    currentLocale.value.code,
    { style: 'currency', currency: (currentLocale.value as any).currency },
  )
    .formatToParts(1)
    .find(part => part.type === 'currency')
    ?.value ?? CURRENCY_DEFAULT
})

const currencyVisibility = computed(() => {
  if (!currency.value) {
    return false
  }

  return props.currencyPosition === 'prepend'
    ? 'prepend'
    : 'append'
})

// Spinbutton: Up and Down step the amount as the buttons do (not in a cell: its arrows move between cells), and
// assistive tech reads the amount and its bounds
const hasStep = computed(() => !!props.step && props.variant !== 'cell' && isEditable.value)

const { handleStepKey } = useNumberStep(model, {
  step: () => props.step,
  min: () => props.min,
  max: () => props.max,
  emptyValue: () => props.emptyValue,
})

function handleInputKeydown(ev: KeyboardEvent) {
  if (hasStep.value && props.variant !== 'cell' && handleStepKey(ev)) {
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

// Styles
const SYMBOL_CLASS = 'pointer-events-none text-sm font-semibold tracking-wide text-muted'
const addonClass = computed(() => cn(inputAddonClass(mergedProps.value.ui), hasStep.value && NUMBER_STEP_ADDON))

defineExpose({
  isTouched: () => isTouched.value,
  focus,
  select,
  blur,
  clear,
  getInputElement,
} satisfies ICurrencyInputExpose)
</script>

<template>
  <InputWrapper
    v-bind="mergeProps(wrapperProps, $attrs)"
    :id="inputId"
    :data-focused="!isBlurred || undefined"
    :has-content="!hasNoValue"
    :ui="mergedProps.ui"
    .focus="focus"
    @click="handleClickWrapper"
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
      v-if="$slots.prepend || currencyVisibility === 'prepend'"
      #prepend
    >
      <span
        v-if="currencyVisibility === 'prepend'"
        data-slot="currency"
        data-position="prepend"
        class="currency-input__symbol ml-3"
        :class="SYMBOL_CLASS"
      >
        {{ currency }}
      </span>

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
        inputmode="numeric"
        :placeholder
        :readonly
        :disabled
        :name="name || path || label || placeholder"
        class="flex-1"
        :class="inputClass"
        v-bind="{ ...ariaProps, ...spinbuttonProps, ...inputProps }"
        @focus="handleFocusOrClick"
        @blur="handleBlur"
        @keydown="handleInputKeydown"
        @beforeinput="handleBeforeInput"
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
      v-if="$slots.append || hasClearableBtn || hasStep || currencyVisibility === 'append'"
      #append
    >
      <div
        data-slot="addon"
        :class="addonClass"
      >
        <span
          v-if="currencyVisibility === 'append'"
          data-slot="currency"
          data-position="append"
          class="currency-input__symbol mr-3"
          :class="SYMBOL_CLASS"
        >
          {{ currency }}
        </span>

        <slot
          name="append"
          :clear="clear"
          :focus="focus"
        />

        <!-- Clear button -->
        <InputClearBtn
          v-if="hasClearableBtn && isEditable"
          :clear-confirmation
          :size
          @clear="clear()"
        />

        <!-- Step -->
        <NumberInputStep
          v-if="hasStep"
          v-bind="props"
          v-model="model"
        />
      </div>
    </template>
  </InputWrapper>
</template>
