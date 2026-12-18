<script setup lang="ts">
import type { FactoryOpts } from 'imask'

// Types
import type { IInputEmits, IInputExpose } from '../types/input-contract.type'
import type { IDateTimeFullInputProps } from './types/date-time-full-input-props.type'

// Functions
import { useInputUtils } from '../functions/useInputUtils'
import { useInputValidationUtils } from '../functions/useInputValidationUtils'
import { createDateTimeMask } from './functions/masked-datetime'
import { focusWithoutOpening, PICKER_ICON_CLASS, usePickerKeyboard } from '../functions/picker-focus'
import { useOverlayPresentation } from '../../../composables/useOverlayPresentation'

// Constants
import { inputAddonClass } from '../../InputWrapper/input-wrapper.theme'

const props = withDefaults(defineProps<IDateTimeFullInputProps>(), {
  ...getComponentProps('dateTimeFullInput'),

  // Without a configured value, follow the public runtime config, the
  // same source the filters and formatters read
  utc: getComponentProps('dateTimeFullInput').utc ?? (() => useRuntimeConfig().public.useUtc),
})

const emits = defineEmits<IInputEmits & {
  (e: 'update:modelValue', val?: Datetime): void
}>()

/** Used for the time part when only a day is picked */
const DEFAULT_TIME = '00:00'

// Utils
const { getCurrentLocaleDateFormat } = useLocale()
const { localeUses24HourTime } = useDateUtils()

const mergedProps = computed(() => {
  return getComponentMergedProps('dateTimeFullInput', props)
})

// Layout
const readonly = toRef(props, 'readonly')
const menuBreakpoint = getComponentProps('menuProxy').breakpoint ?? 'sm'

const is12h = computed(() => !localeUses24HourTime())
const datePattern = computed(() => getCurrentLocaleDateFormat())

function isEmptyValue(val?: any) {
  return val === '' || isNil(val) || isEqual(val, props.emptyValue)
}

/** Builds a `Temporal.ZonedDateTime` out of an ISO date and a stored 24h `HH:mm` time. */
function buildValue(isoDate: string, time: string) {
  const [hh = '00', mm = '00'] = time.split(':')
  const date = toPlainDate(isoDate)

  if (!date) {
    return undefined
  }

  return date.toZonedDateTime({
    timeZone: props.utc ? 'UTC' : localTimeZone(),
    plainTime: { hour: Number(hh), minute: Number(mm) },
  })
}

// The server's zone while hydrating its text, then the browser's
const timeZone = useDisplayTimeZone()

// Mask
const mask = computed<FactoryOpts>(() => {
  const shownTimeZone = props.utc ? undefined : timeZone.value

  return createDateTimeMask({
    datePattern: datePattern.value,
    emptyValue: props.emptyValue,
    is12h: is12h.value,
    fromValue: value => {
      const date = toZonedDateTime(value, { utc: props.utc })

      if (!date) {
        return undefined
      }

      // Only a serialized instant is shown in the display zone: a datetime
      // without a zone, a Date or a Temporal object keeps its own zone
      const shown = shownTimeZone && isSerializedInstant(value) ? date.withTimeZone(shownTimeZone) : date

      return {
        date: formatDatePattern(shown, datePattern.value),
        time: formatDatePattern(shown, 'HH:mm'),
      }
    },
    toValue: ({ date, time }) => {
      const parsed = parseDatePattern(date, datePattern.value)

      if (!parsed) {
        return undefined
      }

      return buildValue(parsed.toPlainDate().toString(), time)
    },
  })
})

// Picker
const menuProxyEl = useTemplateRef('menuProxyEl')
const pickerEl = useTemplateRef('pickerEl')
const isPickerActive = ref(false)
// The picker switches to compact tabs whenever MenuProxy switches to Dialog
const { isCompact } = useOverlayPresentation({
  kind: 'picker',
  minPopoverWidth: menuBreakpoint,
  isOpen: isPickerActive,
})

// Closing the picker commits only a value picked in it, not the draft the
// mask normalized from the bound value
let isPickedInPicker = false

// Layout
const preventSync = autoResetRef(false, 50)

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
  elMask,
  handleFocusOrClick,
  handlePointerDown,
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
        nextTick(() => pickerEl.value?.sync())
      }
    },
  },
  menuElRef: menuProxyEl,
  preventFocusOnTouch: true,
})

const ignoredEls = computed(() => [
  `#${inputId}-wrapper [data-focusable]`,
])

const { path } = useInputValidationUtils(props)

// Value
function getValueDate() {
  if (isEmptyValue(model.value)) {
    return undefined
  }

  return toZonedDateTime(model.value, { utc: props.utc })
}

const dateValue = computed(() => getValueDate()?.toPlainDate().toString())
const timeValue = computed(() => {
  const date = getValueDate()

  return date ? formatDatePattern(date, 'HH:mm') : undefined
})

function setDateTime(payload: { value?: Datetime, valueType: 'date' | 'time' }) {
  const { value, valueType } = payload

  if (!value) {
    model.value = props.emptyValue

    return
  }

  if (valueType === 'date') {
    const isoDate = toPlainDate(value, { utc: props.utc })?.toString()

    if (!isoDate) {
      return
    }

    model.value = buildValue(isoDate, timeValue.value ?? DEFAULT_TIME)

    return
  }

  const isoDate = dateValue.value ?? today(props.utc ? 'UTC' : undefined).toString()

  model.value = buildValue(isoDate, String(value))
}

/** Index of the first `HH` digit in the masked value (`DD.MM.YYYY HH:mm`). */
function getTimeCursorPosition() {
  return datePattern.value.length + 1
}

function markFocused() {
  isBlurred.value = false
  isTouched.value ||= !props.disabled && !props.readonly
}

function placeCursorOnTime() {
  const input = getInputElement()
  const mask = elMask.value

  if (!input || !mask) {
    return
  }

  // The shared focus handler closes every open menu, so the caret moves without it
  if (document.activeElement !== input) {
    focusWithoutOpening(input, markFocused)
  }

  mask.updateCursor(getTimeCursorPosition())
}

function handleDateSelect(val?: Datetime) {
  preventSync.value = true
  isPickedInPicker = true
  setDateTime({ value: val, valueType: 'date' })

  if (props.autoClose) {
    menuProxyEl.value?.hide()

    return
  }

  // On a narrow viewport the time is picked in its own tab – move the user on
  if (isCompact.value) {
    pickerEl.value?.showPane('time')

    return
  }

  if (val) {
    nextTick(placeCursorOnTime)
  }
}

function handleTimeSelect(val?: string) {
  preventSync.value = true
  isPickedInPicker = true
  setDateTime({ value: val, valueType: 'time' })
}

function handleNow() {
  isPickedInPicker = true
  // The field holds minutes, like a picked value (see `buildValue`)
  model.value = startOf(now(props.utc ? 'UTC' : undefined), 'minute')

  if (props.autoClose ?? !isCompact.value) {
    menuProxyEl.value?.hide()
  }
}

// Apply commits even when the focus comes back to the input as the picker
// closes (Firefox focuses the tapped button, and the menu returns the focus)
let isApplied = false

function handleApply() {
  isApplied = true
  menuProxyEl.value?.hide()
}

function handleClear() {
  clear()
}

// A touch pick never focuses the input, so closing the picker is its blur:
// commit the draft that `emitOnBlur` or the cell variant would keep otherwise
function handlePickerHide() {
  isPickerActive.value = false

  if (isPickedInPicker && (isApplied || document.activeElement !== el.value)) {
    commit()
  }

  isPickedInPicker = false
  isApplied = false
}

function handlePickerShow() {
  nextTick(() => pickerEl.value?.sync())
}

function handlePickerIconClick(ev: MouseEvent) {
  if (isPickerActive.value) {
    ev.preventDefault()
    ev.stopPropagation()

    return
  }

  isPickerActive.value = true
}

// Keyboard ~ Alt + ArrowDown moves into the calendar, Escape or a pick there comes back
const pickerKeyboard = usePickerKeyboard({
  isOpen: () => isPickerActive.value,
  open: () => menuProxyEl.value?.show(),
  focusCalendar: () => pickerEl.value?.focusCalendar(),
  pickerId: () => inputId,
  getInput: () => el.value,
  onFocused: markFocused,
})

function handleKeydown(event: KeyboardEvent) {
  if (!props.readonly && !props.disabled && pickerKeyboard.handleKeydown(event)) {
    return
  }

  handleInputKeydown(event)
}

// Styles - append
const appendClass = computed(() => inputAddonClass(mergedProps.value.ui))

defineExpose({
  isTouched: () => isTouched.value,
  focus,
  select,
  blur,
  clear,
  getInputElement,
} satisfies IInputExpose)
</script>

<template>
  <InputWrapper
    v-bind="{ ...wrapperProps, '.focus': focus }"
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
        :placeholder="placeholder"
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
        @mousedown="handlePointerDown"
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
          @mousedown="handlePickerIconClick"
          @click.stop.prevent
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
        class="h-auto! w-auto!"
        :class="isCompact ? 'max-w-[92vw]!' : 'max-w-[90vw]!'"
        :ui="{ content: 'p-0' }"
        data-onboarding="datetime-full-picker-menu"
        :data-picker-for="inputId"
        @before-hide="pickerKeyboard.handleBeforeHide"
        @hide="handlePickerHide"
        @show="handlePickerShow"
      >
        <DateTimeFullInputPicker
          ref="pickerEl"
          :allowed-days
          :disabled-days
          :date-value="dateValue"
          :time-value="timeValue"
          :is-12h
          :is-compact
          :utc
          @apply="handleApply"
          @clear="handleClear"
          @now="handleNow"
          @update:date-value="handleDateSelect"
          @update:time-value="handleTimeSelect"
        />
      </MenuProxy>
    </template>
  </InputWrapper>
</template>
