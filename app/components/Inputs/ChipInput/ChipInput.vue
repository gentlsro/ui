<script setup lang="ts">
// Types
import type { IInputEmits, IInputExpose } from '../types/input-contract.type'
import type { IChipInputProps } from './types/chip-input-props.type'

// Functions
import { isInputFocusTarget, useInputWrapperUtils } from '../functions/useInputWrapperUtils'
import { useInputValidationUtils } from '../functions/useInputValidationUtils'

// Theme
import { inputAddonClass } from '../../InputWrapper/input-wrapper.theme'

const props = withDefaults(defineProps<IChipInputProps>(), {
  ...getComponentProps('field', [
    'size',
    'errorTakesSpace',
    'errorVisible',
    'required',
    'stackLabel',
    'readonly',
    'ui',
    'inputProps',
  ]),
})

const emits = defineEmits<IInputEmits>()

const model = defineModel<Array<string | number>>()

// Utils
const { getInputWrapperProps } = useInputWrapperUtils()
const { path, validationResult } = useInputValidationUtils(props, { includeChildren: true })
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

const isTouched = ref(false)

function focus(_alignCursor?: boolean, preventScroll?: boolean) {
  inputEl.value?.focus({ preventScroll })
}

function handleClickWrapper(event: MouseEvent) {
  if (event.target instanceof Element && isInputFocusTarget(event.target)) {
    focus()
  }
}

function handleFocus() {
  isTouched.value ||= isEditable.value
  emits('focus')
}

function handleBlur(event: FocusEvent) {
  addValues(draft.value)
  emits('blur', event)
}

function clear(shouldFocusAfterClear = inputEl.value?.matches(':focus')) {
  if (!isEditable.value) {
    return
  }

  draft.value = ''
  model.value = []
  if (shouldFocusAfterClear) {
    focus()
  }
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
  isTouched: () => isTouched.value,
  getInputElement: () => inputEl.value ?? undefined,
  focus,
  select: () => inputEl.value?.select(),
  blur: () => inputEl.value?.blur(),
  clear,
} satisfies IInputExpose)
</script>

<template>
  <InputWrapper
    v-bind="wrapperProps"
    :id="inputId"
    :validation="validationResult"
    :ui="mergedProps.ui"
    :has-content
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
          @focus="handleFocus"
          @blur="handleBlur"
        >
      </div>
    </template>

    <template
      v-if="$slots.hint"
      #hint
    >
      <slot name="hint" />
    </template>

    <template
      v-if="$slots.append || hasClearableBtn"
      #append
    >
      <div
        data-slot="addon"
        :class="addonClass"
      >
        <slot
          name="append"
          :clear="clear"
          :focus="focus"
        />

        <InputClearBtn
          v-if="hasClearableBtn"
          :clear-confirmation
          :size
          @mousedown.prevent
          @clear="clear()"
        />
      </div>
    </template>
  </InputWrapper>
</template>
