<script setup lang="ts">
import { mergeProps } from 'vue'
import type { FactoryOpts } from 'imask'

// Types
import type { IInputEmits } from '../types/input-contract.type'
import type { IDateInputExpose } from './types/date-input-expose.type'
import type { IDateInputProps } from './types/date-input-props.type'

// Functions
import { useInputUtils } from '../functions/useInputUtils'
import { useInputValidationUtils } from '../functions/useInputValidationUtils'
import { MaskedDateRange } from './functions/masked-date-range'
import { PICKER_ICON_CLASS, usePickerKeyboard } from '../functions/picker-focus'

// Constants
import { inputAddonClass } from '../../InputWrapper/input-wrapper.theme'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<IDateInputProps>(), {
  ...getComponentProps('dateInput'),

  // Without a configured value, follow the public runtime config, the
  // same source the filters and formatters read
  utc: getComponentProps('dateInput').utc ?? (() => useRuntimeConfig().public.useUtc),
})

const emits = defineEmits<IInputEmits & {
  (e: 'update:modelValue', val?: Datetime): void
}>()

// Utils
const { getCurrentLocaleDateFormat } = useLocale()
const { formatDate, parseDate } = useDateUtils()

const mergedProps = computed(() => {
  return getComponentMergedProps('dateInput', props)
})

function isDate(date?: any) {
  if (date === '' || isNil(date) || date === props.emptyValue) {
    return false
  }

  return true
}

/**
 * Reads a model value as a calendar `Temporal.PlainDate`. A string emitted in
 * `props.format` is read through that pattern, because an unpatterned parse
 * swaps or rejects day-first formats such as `DD.MM.YYYY`.
 */
function toInputPlainDate(val: Datetime, shownTimeZone?: string) {
  if (typeof val === 'string' && props.format && !/^\d{4}-\d{2}-\d{2}/.test(val)) {
    return parseDatePattern(val, props.format)?.toPlainDate()
  }

  if (!props.utc && shownTimeZone && isSerializedInstant(val)) {
    return toPlainDate(val, { timeZone: shownTimeZone })
  }

  return toPlainDate(val, { utc: props.utc })
}

// Mask
const PATTERN = computed(() => getCurrentLocaleDateFormat())

// The server's zone while hydrating its text, then the browser's
const timeZone = useDisplayTimeZone()

const mask = computed<FactoryOpts>(() => {
  const shownTimeZone = timeZone.value

  // The last value formatted and its text. That text reads back as the value
  // itself: an instant shows only its day, and reading the day back as its
  // start would rewrite a value nobody edited
  let shown: { text: string, value: Datetime } | undefined

  return {
    // Keep day/month/year blocks independent when deleting in the middle.
    // Backticks are IMask boundaries, not part of the displayed date format.
    mask: PATTERN.value.replace(/DD|MM|YYYY/g, block => `\`${block}`),
    pattern: PATTERN.value,
    lazy: false,
    overwrite: true,
    blocks: {
      DD: {
        mask: MaskedDateRange,
        placeholderChar: 'D',
        autofix: 'pad',
        from: 1,
        to: 31,
        maxLength: 2,
      },
      MM: {
        mask: MaskedDateRange,
        placeholderChar: 'M',
        autofix: 'pad',
        from: 1,
        to: 12,
        maxLength: 2,
      },
      YYYY: {
        mask: MaskedDateRange,
        placeholderChar: 'Y',
        autofix: 'pad',
        from: 1900,
        to: 2999,
        maxLength: 4,
      },
    },
    format: (val: any) => {
      if (!isDate(val)) {
        return PATTERN.value
      }
      if (isMaskString(val)) {
        return val
      }

      const date = toInputPlainDate(val, shownTimeZone)

      if (!date) {
        return typeof val === 'string' && /[DMY]/.test(val) ? val : PATTERN.value
      }

      const text = formatDate(date, 'short')

      shown = { text, value: val }

      return text
    },
    parse: (val: any) => {
      if (!isDate(val)) {
        return props.emptyValue
      }
      if (isMaskString(val)) {
        return val
      }
      if (shown && val === shown.text) {
        return shown.value
      }

      const parsedDate = parseDate(val, { isLocalString: true })?.toPlainDate()

      // Keep partial drafts (`21.MM.YYYY`, `15.0M.2026`) as-is so IMask / useInputUtils
      // do not treat an in-progress edit as an empty value and wipe the mask.
      if (!parsedDate) {
        return val
      }

      return props.format
        ? formatDatePattern(parsedDate, props.format)
        : parsedDate
    },
  }
})

function isMaskString(val?: string) {
  return val === PATTERN.value
}

// Layout
const readonly = toRef(props, 'readonly')
const preventSync = autoResetRef(false, 50)

const ignoredEls = computed(() => [
  `#${inputId}-wrapper [data-focusable]`,
])

// Closing the picker commits only a value picked in it. A bound value the
// parent changed without changing its text never reaches the mask, so the
// draft can still hold the previous value
let isPickedInPicker = false

function handleDateSelect(val: Temporal.PlainDate) {
  preventSync.value = true
  isPickedInPicker = true
  model.value = props.format ? formatDatePattern(val, props.format) : val

  if (props.autoClose) {
    menuProxyEl.value?.hide()
  }
}

// A touch pick never focuses the input, so closing the picker is its blur:
// commit the draft that `emitOnBlur` or the cell variant would keep otherwise
function handlePickerHide() {
  if (isPickedInPicker && document.activeElement !== el.value) {
    commit()
  }

  isPickedInPicker = false
}

// Picker
const isPickerActive = ref(false)
const menuProxyEl = useTemplateRef('menuProxyEl')
const datePickerEl = useTemplateRef('datePickerEl')

const {
  el,
  inputId,
  model,
  commit,
  masked,
  wrapperProps,
  hasNoValue,
  hasContent,
  hasClearableBtn,
  label,
  isBlurred,
  isTouched,
  handleFocusOrClick,
  handleMouseDown,
  handleClickWrapper,
  focus,
  select,
  handleBlur,
  handleKeydown: handleInputKeydown,
  blur,
  clear,
  getInputElement,
} = useInputUtils({
  emit: emits,
  props,
  maskRef: mask,
  preserveValueOnMaskChange: true,
  maskEventHandlers: {
    onCompleted: () => {
      if (!preventSync.value) {
        nextTick(() => datePickerEl.value?.sync())
      }
    },
  },
  menuElRef: menuProxyEl,
  preventFocusOnTouch: true,
})

const { path } = useInputValidationUtils(props)

// Keyboard ~ Alt + ArrowDown moves into the calendar, Escape or a pick there comes back
const pickerKeyboard = usePickerKeyboard({
  isOpen: () => isPickerActive.value,
  open: () => menuProxyEl.value?.show(),
  focusCalendar: () => datePickerEl.value?.focus(),
  pickerId: () => inputId,
  getInput: () => el.value,
  onFocused: () => {
    isBlurred.value = false
    isTouched.value ||= !props.disabled && !props.readonly
  },
})

function handleKeydown(event: KeyboardEvent) {
  if (!props.readonly && !props.disabled && pickerKeyboard.handleKeydown(event)) {
    return
  }

  handleInputKeydown(event)
}

// The picker reads a `props.format` string through its pattern too
const pickerModel = computed(() => {
  if (!isDate(model.value)) {
    return model.value
  }

  return typeof model.value === 'string' && props.format && !/^\d{4}-\d{2}-\d{2}/.test(model.value)
    ? toInputPlainDate(model.value, timeZone.value)
    : model.value
})

// Styles - append
const appendClass = computed(() => inputAddonClass(mergedProps.value.ui))

defineExpose({
  isTouched: () => isTouched.value,
  focus,
  select,
  blur,
  clear,
  getInputElement,
} satisfies IDateInputExpose)
</script>

<template>
  <InputWrapper
    v-bind="mergeProps(wrapperProps, $attrs, { '.focus': focus })"
    :id="inputId"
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
        type="text"
        :value="masked"
        :placeholder
        :readonly
        :disabled
        autocomplete="off"
        :name="name || path || label || placeholder"
        class="flex-1 tabular-nums"
        :class="inputClass"
        :style="{
          ...(hasNoValue && { color: 'var(--placeholder-color)' }),
        }"
        v-bind="{ ...ariaProps, ...inputProps }"
        @mousedown="handleMouseDown"
        @focus="handleFocusOrClick"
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

        <div
          v-if="!noPickerIcon && !readonly && !disabled"
          data-slot="picker-icon"
          class="i-lucide:calendar"
          :class="PICKER_ICON_CLASS"
        />

        <InputClearBtn
          v-if="hasClearableBtn"
          :clear-confirmation
          :size
          @clear="clear()"
        />
      </div>
    </template>

    <template #menu>
      <MenuProxy
        ref="menuProxyEl"
        v-model="isPickerActive"
        manual
        position="center"
        placement="bottom-start"
        no-uplift
        :fit="false"
        :reference-target="el"
        :ignore-click-outside="ignoredEls"
        class="h-auto! w-auto! max-w-[400px]! min-w-[280px]!"
        :ui="{ content: 'p-0' }"
        data-onboarding="date-picker-menu"
        :data-picker-for="inputId"
        @before-hide="pickerKeyboard.handleBeforeHide"
        @hide="handlePickerHide"
      >
        <DatePicker
          ref="datePickerEl"
          :model-value="pickerModel"
          :allowed-days
          :disabled-days
          :utc
          @mousedown.stop.prevent
          @update:model-value="handleDateSelect"
        />
      </MenuProxy>
    </template>
  </InputWrapper>
</template>
