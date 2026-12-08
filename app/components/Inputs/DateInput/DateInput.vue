<script setup lang="ts" vapor>
import { mergeProps } from 'vue'
import type { FactoryOpts } from 'imask'

// Types
import type { IDateInputExpose } from './types/date-input-expose.type'
import type { IDateInputProps } from './types/date-input-props.type'

// Functions
import { useInputUtils } from '../functions/useInputUtils'
import { useInputValidationUtils } from '../functions/useInputValidationUtils'
import { MaskedDateRange } from './functions/masked-date-range'

// Constants
import { INPUT_WRAPPER_DEFAULT_PROPS } from '../../InputWrapper/constants/input-wrapper-default-props'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<IDateInputProps>(), {
  ...getComponentProps('dateInput'),

  // Without a configured value, follow the public runtime config, the
  // same source the filters and formatters read
  utc: getComponentProps('dateInput').utc ?? (() => useRuntimeConfig().public.useUtc),
})

const emits = defineEmits<{
  (e: 'update:modelValue', val?: Datetime): void
  (e: 'focus'): void
  (e: 'blur'): void
  (e: 'clear'): void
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
 * Reads a model value as a date. A string emitted in `props.format` is read
 * through that pattern, because an unpatterned parse swaps or rejects
 * day-first formats such as `DD.MM.YYYY`.
 */
function toDayjs(val: Datetime) {
  if (typeof val === 'string' && props.format && !/^\d{4}-\d{2}-\d{2}/.test(val)) {
    const date = $date(val, props.format, true)

    return date.isValid()
      ? $date(date.format('YYYY-MM-DD'), { utc: props.utc })
      : date
  }

  return $date(val, { utc: props.utc })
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

      // `toDayjs` drops whether the value was a serialized instant, and only
      // such a value is shown in the display zone: pass it on as a timestamp
      const date = toDayjs(val)
      const text = props.utc
        ? formatDate(date, 'utcShort')
        : formatDate(isSerializedInstant(val) ? date.valueOf() : date, 'short', shownTimeZone)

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

      const parsedDate = parseDate(val, { isLocalString: true }).format('YYYY-MM-DD')

      return props.format
        ? $date(parsedDate, { utc: props.utc }).format(props.format)
        : $date(parsedDate, { utc: props.utc })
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
  `#${inputId}-wrapper .input-wrapper__focusable`,
])

// Closing the picker commits only a value picked in it. A bound value the
// parent changed without changing its text never reaches the mask, so the
// draft can still hold the previous value
let isPickedInPicker = false

function handleDateSelect(val: DateValue) {
  preventSync.value = true
  isPickedInPicker = true
  model.value = props.format ? val.format(props.format) : val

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
  handleKeydown,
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

// The picker reads a `props.format` string through its pattern too
const pickerModel = computed(() => isDate(model.value) ? toDayjs(model.value) : model.value)

// Wrapper class
const wrapperClass = computed(() => {
  return !isBlurred.value ? 'is-focused' : ''
})

// Styles - append
const appendClass = computed(() => {
  return mergedProps.value.ui?.appendClass?.({
    defaults: INPUT_WRAPPER_DEFAULT_PROPS.ui.appendClass(),
  })
})

// Styles - append
const appendStyle = computed(() => {
  return mergedProps.value.ui?.appendStyle?.()
})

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
    v-bind="mergeProps(wrapperProps, $attrs)"
    :id="inputId"
    :class="wrapperClass"
    :has-content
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
      v-if="$slots.prepend"
      #prepend
    >
      <slot
        name="prepend"
        :clear="clear"
        :focus="focus"
      />
    </template>

    <template #default="{ inputClass, inputStyle, ariaProps }">
      <input
        :id="inputId"
        ref="el"
        flex="1"
        type="text"
        :value="masked"
        :placeholder
        :readonly
        :disabled
        autocomplete="off"
        :name="name || path || label || placeholder"
        class="control"
        :class="inputClass"
        :style="{
          ...inputStyle,
          ...(hasNoValue && { color: 'var(--placeholder-color)' }),
        }"
        v-bind="{ ...ariaProps, ...inputProps }"
        @mousedown="handleMouseDown"
        @focus="handleFocusOrClick"
        @blur="handleBlur"
        @keydown="handleKeydown"
      >
    </template>

    <!-- Append -->
    <template
      v-if="$slots.append || hasClearableBtn || (!readonly && !disabled)"
      #append
    >
      <div
        :class="appendClass"
        :style="appendStyle"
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
          @clear="clear()"
        />

        <div
          v-if="!noPickerIcon && !readonly && !disabled"
          class="picker-icon i-system-uicons:calendar-date"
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
        h="!auto"
        w="!auto"
        min-w="!280px"
        max-w="!400px"
        :ui="{ contentClass: ({ defaults }) => `${defaults.base} !p-0` }"
        data-onboarding="date-picker-menu"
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

<style lang="scss" scoped>
.control {
  font-variant-numeric: tabular-nums;
}

.picker-icon {
  @apply cursor-pointer color-ca h-6 w-6 group-[.wrapper--sm]/wrapper:(h-4 w-4) group-[.wrapper--xs]/wrapper:(h-3.5 w-3.5);
}
</style>
