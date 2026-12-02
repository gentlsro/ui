<script setup lang="ts">
// Types
import type { IChipInputProps } from './types/chip-input-props.type'

// Functions
import { useInputWrapperUtils } from '../functions/useInputWrapperUtils'
import { useInputValidationUtils } from '../functions/useInputValidationUtils'

const props = withDefaults(defineProps<IChipInputProps>(), {
  ...getComponentProps('field', ['size', 'errorTakesSpace', 'errorVisible', 'stackLabel', 'readonly', 'ui', 'inputProps']),
})

const model = defineModel<Array<string | number>>()

// Utils
const { getInputWrapperProps } = useInputWrapperUtils()
const { path } = useInputValidationUtils(props)
const { currentLocaleCode } = useLocale()

// (`useNumber()` keeps the locale it was called in, so a locale switch would not reach it)
const numberUtils = computed(() => useNumber({ localeIso: currentLocaleCode.value }))

const mergedProps = computed(() => {
  return getComponentMergedProps('field', props)
})

// Layout
const inputEl = useTemplateRef('inputEl')
const draft = ref('')
const inputId = useId()
const wrapperProps = getInputWrapperProps(props)
const isNumber = computed(() => !!props.dataType && isNumberDataType(props.dataType))
const isEditable = computed(() => !props.readonly && !props.disabled)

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
      return /\d/.test(part) ? [numberUtils.value.parseNumber(part)] : []
    })
}

function addValues(text: string) {
  const values = parseValues(text)

  if (values.length) {
    model.value = [...(model.value ?? []), ...values]
  }

  draft.value = ''
}

function removeValue(idx: number) {
  model.value = model.value?.toSpliced(idx, 1)
}

function handleKeydown(ev: KeyboardEvent) {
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
  const text = ev.clipboardData?.getData('text') ?? ''

  if (/[\n\t;]/.test(text) || (!isNumber.value && text.includes(','))) {
    ev.preventDefault()
    addValues(`${draft.value}${text}`)
  }
}

defineExpose({
  focus: () => inputEl.value?.focus(),
  blur: () => inputEl.value?.blur(),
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
    <template #label="labelProps">
      <slot
        name="label"
        v-bind="labelProps"
      />
    </template>

    <template #default="{ inputClass, inputStyle, ariaProps }">
      <div
        class="chip-input control"
        :class="inputClass"
        :style="inputStyle"
      >
        <Chip
          v-for="(value, idx) in model"
          :key="`${idx}-${value}`"
          :label="isNumber ? numberUtils.formatNumber(value) : value"
          :has-remove="isEditable"
          @remove="removeValue(idx)"
        />

        <input
          :id="inputId"
          ref="inputEl"
          v-model="draft"
          class="chip-input__input"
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
  </InputWrapper>
</template>

<style scoped lang="scss">
.chip-input {
  @apply flex flex-wrap items-center gap-1 w-full;

  &__input {
    @apply flex-1 min-w-12 bg-transparent outline-none;
  }
}
</style>
