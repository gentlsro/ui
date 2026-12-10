<script setup lang="ts" vapor>
// Types
import type { IChipInputProps } from './types/chip-input-props.type'

// Functions
import { useInputWrapperUtils } from '../functions/useInputWrapperUtils'
import { useInputValidationUtils } from '../functions/useInputValidationUtils'

// Theme
import { inputAddonClass } from '../../InputWrapper/input-wrapper.theme'

const props = withDefaults(defineProps<IChipInputProps>(), {
  ...getComponentProps('field', ['size', 'errorTakesSpace', 'errorVisible', 'stackLabel', 'readonly', 'ui', 'inputProps']),
})

const emits = defineEmits<{
  (e: 'clear'): void
}>()

const model = defineModel<Array<string | number>>()

// Utils
const { getInputWrapperProps } = useInputWrapperUtils()
const { path } = useInputValidationUtils(props)
const { parseNumber, formatNumber } = useNumber()

const mergedProps = computed(() => {
  return getComponentMergedProps('field', props)
})

// Layout
const inputEl = useTemplateRef<HTMLInputElement>('inputEl')
const draft = ref('')
const inputId = useId()
const wrapperProps = getInputWrapperProps(props)
const isNumber = computed(() => !!props.dataType && isNumberDataType(props.dataType))
const isEditable = computed(() => !props.readonly && !props.disabled)
const hasClearableBtn = computed(() => {
  return isEditable.value && !!props.clearable && (!!model.value?.length || !!draft.value)
})
const addonClass = computed(() => inputAddonClass(mergedProps.value.ui))

const hasContent = computed(() => {
  return !!model.value?.length || !!draft.value || !!props.placeholder
})

// Turns the text into values; a pasted list (one per line, a spreadsheet column) splits too,
// a comma only for texts (in numbers, it is a decimal or a thousand separator)
function parseValues(text: string) {
  const separator = isNumber.value ? /[\n\t;]/ : /[\n\t;,]/

  return text
    .split(separator)
    .map(part => part.trim())
    .filter(Boolean)
    .flatMap<string | number>(part => {
      if (!isNumber.value) {
        return [part]
      }

      // A value without a digit is not a number (`parseNumber` would make it 0)
      return /\d/.test(part) ? [parseNumber(part)] : []
    })
}

function addValues(text: string) {
  if (!isEditable.value) {
    return
  }

  const values = parseValues(text)

  if (values.length) {
    model.value = [...(model.value ?? []), ...values]
  }

  draft.value = ''
}

function removeValue(idx: number) {
  if (!isEditable.value) {
    return
  }

  model.value = model.value?.toSpliced(idx, 1)
}

function clear() {
  if (!isEditable.value) {
    return
  }

  draft.value = ''
  model.value = []
  emits('clear')
}

function handleKeydown(ev: KeyboardEvent) {
  if (!isEditable.value) {
    return
  }

  // Enter with nothing typed is left to the form (submit)
  if (ev.key === 'Enter' && draft.value.trim()) {
    ev.preventDefault()
    ev.stopPropagation()
    addValues(draft.value)
  }

  if (ev.key === 'Backspace' && !draft.value && model.value?.length) {
    removeValue(model.value.length - 1)
  }
}

function handlePaste(ev: ClipboardEvent) {
  if (!isEditable.value) {
    return
  }

  const text = ev.clipboardData?.getData('text') ?? ''

  if (/[\n\t;]/.test(text) || (!isNumber.value && text.includes(','))) {
    ev.preventDefault()
    addValues(`${draft.value}${text}`)
  }
}

defineExpose({
  focus: () => inputEl.value?.focus(),
  blur: () => inputEl.value?.blur(),
  clear,
})
</script>

<template>
  <InputWrapper
    v-bind="wrapperProps"
    :id="inputId"
    :ui="mergedProps.ui"
    :has-content
    @click="inputEl?.focus()"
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

    <!-- The chips sit in the field's padding, like a Selector's -->
    <template #default="{ inputClass, ariaProps }">
      <div
        data-slot="chips"
        class="flex w-full flex-wrap items-center gap-1"
        :class="inputClass"
      >
        <Chip
          v-for="(value, idx) in model"
          :key="`${idx}-${value}`"
          :label="isNumber ? formatNumber(value) : value"
          :has-remove="isEditable"
          @remove="removeValue(idx)"
        />

        <input
          :id="inputId"
          ref="inputEl"
          v-model="draft"
          class="min-w-12 flex-1 bg-transparent outline-none"
          :inputmode="isNumber ? 'decimal' : 'text'"
          :placeholder="model?.length ? undefined : placeholder"
          :readonly
          :disabled
          autocomplete="off"
          spellcheck="false"
          :name="name || path || placeholder"
          v-bind="{ ...ariaProps, ...inputProps }"
          @keydown="handleKeydown"
          @paste="handlePaste"
          @blur="addValues(draft)"
        >
      </div>
    </template>

    <template
      v-if="$slots.append || hasClearableBtn"
      #append
    >
      <div
        data-slot="addon"
        :class="addonClass"
      >
        <slot name="append" />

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
