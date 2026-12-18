<script setup lang="ts">
import { mergeProps } from 'vue'
import { MaskedRange } from 'imask'
import type { FactoryOpts } from 'imask'

// Types
import type { IInputEmits } from '../types/input-contract.type'
import type { ITimeInputExpose } from './types/time-input-expose.type'
import type { ITimeInputProps } from './types/time-input-props.type'

// Functions
import { useInputUtils } from '../functions/useInputUtils'
import { useInputValidationUtils } from '../functions/useInputValidationUtils'
import { parseTimeParts, toDisplayHour as toDisplayHourValue, toStoredHour as toStoredHourValue } from '../functions/time-format'
import { PICKER_ICON_CLASS } from '../functions/picker-focus'

// Constants
import { inputAddonClass } from '../../InputWrapper/input-wrapper.theme'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<ITimeInputProps>(), {
  ...getComponentProps('timeInput'),
})

const emits = defineEmits<IInputEmits & {
  (e: 'update:modelValue', val?: any): void
  (e: 'validation-reset', val?: string | undefined | null): void
}>()

// Utils
const { localeUses24HourTime } = useDateUtils()

const is12h = computed(() => !localeUses24HourTime())

const mergedProps = computed(() => {
  return getComponentMergedProps('timeInput', props)
})

function isTime(time: any) {
  if (time === '' || isNil(time) || time === props.emptyValue) {
    return false
  }

  return true
}

function isMaskString(val?: string) {
  return val === PATTERN
}

function toPickerHour(hh: string) {
  return toDisplayHourValue(hh, is12h.value)
}

function toStoredHour(pickerHour: string, am = isAm.value) {
  return toStoredHourValue(pickerHour, is12h.value, am)
}

function localizeTime(time?: string | undefined) {
  if (!isTime(time) || isMaskString(time)) {
    return ''
  }

  const [hh = '00', mm = '00'] = time!.split(':')

  return `${toPickerHour(hh)}:${mm.padStart(2, '0')}`
}

// The stored 24h `HH:mm`, padded and without seconds: the value the mask's
// `parse` writes to the draft, so a draft and the bound value compare equal
function normalizeTime(time?: string | undefined) {
  if (!isTime(time) || isMaskString(time)) {
    return ''
  }

  const [hh = '00', mm = '00'] = time!.split(':')

  return `${hh.padStart(2, '0')}:${mm.padStart(2, '0')}`
}

function delocalizeTime(time?: string | undefined) {
  if (!isTime(time) || isMaskString(time)) {
    return ''
  }

  const [hh = '00', mm = '00'] = time!.split(':')

  return `${toStoredHour(hh)}:${mm.padStart(2, '0')}`
}

// Constants
const PATTERN = 'HH:mm'

// Layout
const readonly = toRef(props, 'readonly')
const preventNextIsAmChange = autoResetRef(false, 50)

const delocalizedTimeParts = computed(() => {
  return parseTimeParts(props.modelValue) ?? { hh: '12', mm: '00' }
})

// Mask
const maskFullTime = computed<FactoryOpts>(() => {
  return {
    mask: PATTERN,
    pattern: PATTERN,
    lazy: false,
    overwrite: true,
    blocks: {
      HH: {
        mask: MaskedRange,
        autofix: 'pad',
        placeholderChar: 'H',
        from: is12h.value ? 1 : 0,
        to: is12h.value ? 12 : 23,
        maxLength: 2,
      },
      mm: {
        mask: MaskedRange,
        autofix: 'pad',
        placeholderChar: 'm',
        from: 0,
        to: 59,
        maxLength: 2,
      },
    },
    format: (val: string) => {
      if (!isTime(val)) {
        return PATTERN
      }

      if (isMaskString(val)) {
        return val
      }

      return localizeTime(val) as string
    },
    parse: (val: string) => {
      if (!isTime(val)) {
        return props.emptyValue
      }

      if (isMaskString(val)) {
        return val
      }

      return delocalizeTime(val)
    },
  }
})

// Layout
const isAm = ref(+delocalizedTimeParts.value.hh < 12)

const modelValueLocalized = computed(() => localizeTime(props.modelValue))

const propsExtended = reactiveComputed(() => ({
  ...props,
  modelValue: normalizeTime(props.modelValue),
}))

const {
  el,
  inputId,
  masked,
  model,
  label,
  wrapperProps,
  hasContent,
  hasClearableBtn,
  hasNoValue,
  isBlurred,
  isTouched,
  focus,
  select,
  blur,
  clear,
  getInputElement,
  handleClickWrapper,
  handleFocusOrClick,
  handleMouseDown,
  handleBlur,
  handleKeydown: handleInputKeydown,
  isEmitOnBlur,
  commit,
} = useInputUtils({
  emit: emits,
  props: propsExtended,
  maskRef: maskFullTime,
  preventFocusOnTouch: true,
  menuElRef: () => timeInputPickerEl.value?.getMenuEl(),
})

const ignoredEls = computed(() => [
  `#${inputId}-wrapper [data-focusable]`,
])

function setAmPm(nextIsAm: boolean) {
  if (!is12h.value || isAm.value === nextIsAm) {
    return
  }

  preventNextIsAmChange.value = false
  isAm.value = nextIsAm
}

function handleKeydown(ev: KeyboardEvent) {
  if (is12h.value && !props.readonly && !props.disabled && !ev.altKey && !ev.ctrlKey && !ev.metaKey) {
    const keyLowercase = ev.key.toLocaleLowerCase()

    if (keyLowercase === 'a') {
      ev.preventDefault()
      setAmPm(true)

      return
    }

    if (keyLowercase === 'p') {
      ev.preventDefault()
      setAmPm(false)

      return
    }
  }

  handleInputKeydown(ev)
}

function handleInput(ev: Event) {
  const { data } = ev as InputEvent

  if (is12h.value && data) {
    const dataLowercase = data.toLocaleLowerCase()

    if (dataLowercase === 'a') {
      setAmPm(true)
    } else if (dataLowercase === 'p') {
      setAmPm(false)
    }
  }

  timeInputPickerEl.value?.sync()
}

// Picker
const timeInputPickerEl = useTemplateRef('timeInputPickerEl')

// A touch pick never focuses the input, so closing the picker is its blur:
// commit the draft that `emitOnBlur` or the cell variant would keep otherwise.
// Without them the debounce has committed the pick already
function handlePickerHide() {
  if (isEmitOnBlur() && document.activeElement !== el.value) {
    commit()
  }
}

function currentDisplayParts() {
  const fromModel = parseTimeParts(typeof model.value === 'string' ? model.value : undefined)
  const fromLocalized = parseTimeParts(modelValueLocalized.value)
  const fromProps = parseTimeParts(props.modelValue)
  const parts = fromModel ?? fromLocalized ?? fromProps ?? { hh: '12', mm: '00' }

  return {
    hh: toPickerHour(parts.hh),
    mm: parts.mm.padStart(2, '0'),
  }
}

// Keep the mask in 12h and emit the 24h value when AM/PM changes.
watch(isAm, am => {
  if (preventNextIsAmChange.value || !is12h.value) {
    return
  }

  const { hh, mm } = currentDisplayParts()

  preventNextIsAmChange.value = true
  model.value = `${hh}:${mm}`
  emits('update:modelValue', `${toStoredHour(hh, am)}:${mm}`)
})

watch(model, () => {
  timeInputPickerEl.value?.sync()
})

watch(() => props.modelValue, val => {
  const parts = parseTimeParts(val)

  if (!parts || !is12h.value) {
    return
  }

  preventNextIsAmChange.value = true
  isAm.value = +parts.hh < 12
})

const { path } = useInputValidationUtils(props)

// Styles - append
const appendClass = computed(() => inputAddonClass(mergedProps.value.ui))

defineExpose({
  isTouched: () => isTouched.value,
  focus,
  select,
  blur,
  clear,
  getInputElement,
} satisfies ITimeInputExpose)
</script>

<template>
  <InputWrapper
    :id="inputId"
    v-bind="mergeProps(wrapperProps, $attrs, { '.focus': focus })"
    :data-focused="!isBlurred || undefined"
    :has-content
    :ui="mergedProps.ui"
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
        type="text"
        inputmode="decimal"
        :placeholder="placeholder"
        :readonly="readonly"
        :disabled="disabled"
        :name="name || path || label || placeholder"
        class="flex-1 tabular-nums"
        :class="inputClass"
        :style="{
          ...(hasNoValue && { color: 'var(--placeholder-color)' }),
        }"
        v-bind="{ ...ariaProps, ...inputProps }"
        @mousedown="handleMouseDown"
        @focus="handleFocusOrClick"
        @input="handleInput"
        @blur="handleBlur"
        @keydown="handleKeydown"
      >
    </template>

    <template
      v-if="$slots.hint"
      #hint
    >
      <slot name="hint" />
    </template>

    <!-- Append -->
    <template
      v-if="$slots.append || hasClearableBtn || (!readonly && !disabled)"
      #append
    >
      <div
        data-slot="addon"
        :class="appendClass"
      >
        <slot
          name="append"
          :clear="clear"
          :focus="focus"
        />

        <template v-if="!readonly && !disabled">
          <!-- AM / PM switch -->
          <Btn
            v-if="is12h"
            no-press-effect
            :label="isAm ? $t('general.am') : $t('general.pm')"
            size="xs"
            tabindex="-1"
            class="shrink-0 text-muted"
            :class="{ 'mr-2': noIcon }"
            @click.stop.prevent="setAmPm(!isAm)"
            @mousedown.stop.prevent=""
          />

          <div
            v-if="!noIcon"
            data-slot="picker-icon"
            class="i-lucide:clock"
            :class="PICKER_ICON_CLASS"
          />
        </template>

        <InputClearBtn
          v-if="hasClearableBtn"
          :clear-confirmation
          :size
          @clear="clear()"
        />
      </div>
    </template>

    <!-- Menu -->
    <template #menu>
      <TimeInputPicker
        ref="timeInputPickerEl"
        v-model="model"
        v-model:is-am="isAm"
        v-model:prevent-next-is-am-change="preventNextIsAmChange"
        :reference-target="el"
        :ignore-click-outside="ignoredEls"
        :is12h="is12h"
        :model-value-localized="modelValueLocalized"
        :shortcuts="shortcuts"
        @hide="handlePickerHide"
      >
        <template
          v-if="$slots.shortcuts"
          #shortcuts
        >
          <slot name="shortcuts" />
        </template>
      </TimeInputPicker>
    </template>
  </InputWrapper>
</template>
