<script setup lang="ts" vapor>
// Types
import type { IDatePickerProps } from './types/datepicker-props.type'
import type { DayEvent } from './types/DayEvent.type'

// Behavior
import { getCalendarDateString, getShownDateString } from './functions/datepicker-calendar-date'
import { useDatePickerSelection } from './functions/useDatePickerSelection'
import { useDatePickerView } from './functions/useDatePickerView'

// Views
import DatePickerCalendar from './DatePickerCalendar.vue'
import DatePickerPeriodGrid from './DatePickerPeriodGrid.vue'

// Theme
import { datePickerTheme } from './date-picker.theme'

const props = withDefaults(defineProps<IDatePickerProps>(), {
  ...getComponentProps('datePicker'),

  // Without a configured value, follow the public runtime config, the
  // same source the filters and formatters read
  utc: getComponentProps('datePicker').utc ?? (() => useRuntimeConfig().public.useUtc),
})
const emits = defineEmits<{
  (e: 'update:period', payload: { period: Period, extendedPeriod: Period }): void
}>()

// Utils
const mergedProps = computed(() => getComponentMergedProps('datePicker', props))
const theme = datePickerTheme()
const ui = computed(() => mergedProps.value.ui ?? {})

// Constants
const MIN_COUNT_OF_WEEKS = 6

// Utils
const {
  getPeriod,
  getExtendedPeriod,
  getDaysInPeriod,
  getCalendarDateValue,
} = useDateUtils()

// The server's zone while hydrating its HTML, then the browser's
const timeZone = useDisplayTimeZone()

// Layout
const originalModel = defineModel<any>()
const {
  getLastValue,
  isSelected,
  isDayDisabled,
  handleDaySelect,
  selectToday,
} = useDatePickerSelection(props, originalModel, timeZone)

const {
  internalValue,
  view,
  navigationDate,
  years,
  navigate,
  inputYear,
  selectMonth,
  selectYear,
  sync,
} = useDatePickerView(props, { getLastValue, timeZone })

// Layout
const excludedDays = toRef(props, 'excludedDays')
const daysCount = computed(() => 7 - props.excludedDays.length)

const daysInPeriod = computed(() => {
  return getDaysInPeriod(extendedPeriod, {
    excludedDays: excludedDays.value,
    currentPeriod: period.value,
    utc: props.utc,

    // Today in the server's zone while hydrating, so near midnight the first
    // render marks the server's today; afterwards each day reads the current
    // date ~ a `utc` calendar marks the user's day too, see `Day.isToday`
    today: timeZone.value ? getCalendarDateString(undefined, timeZone.value) : undefined,
  })
})

const eventsByDay = computed(() => {
  return props.events?.reduce((agg, event) => {
    // Keyed by the same calendar dates the day cells carry; an event given as
    // an instant is read in the display zone, like a stored instant
    const day = getShownDateString(event.date, { utc: props.utc, timeZone: timeZone.value })

    if (agg[day] === undefined) {
      agg[day] = []
    }

    agg[day].push(event)

    return agg
  }, {} as Record<string, DayEvent[]>)
})

// Keyboard focus ~ the calendar date (`YYYY-MM-DD`) the grid's tab stop is on,
// once a key or a click has moved it; until then the grid picks one itself
const focusedDate = ref<string>()
const calendarEl = useTemplateRef('calendarEl')

// A key moved the focus into another month: show that month
function handleFocusMove(date: string) {
  focusedDate.value = date

  const month = startOf(Temporal.PlainDate.from(date), 'month')

  if (!month.equals(navigationDate.value)) {
    internalValue.value = month
  }
}

function handleSelectToday() {
  const todayDate = getCalendarDateValue(undefined, { utc: props.utc })

  view.value = 'days'
  internalValue.value = startOf(todayDate, 'month')
  focusedDate.value = todayDate.toString()
  selectToday()
}

function syncView() {
  focusedDate.value = undefined
  sync()
}

// A primitive guard: a VDOM parent's re-render can invalidate prop reads of a
// Vapor child, and new period objects would re-emit `update:period` every time
const isUtc = computed(() => !!props.utc)

const period = computed(() => {
  return getPeriod({ dateRef: internalValue, unit: 'month', utc: isUtc.value })
})

const extendedPeriod = computed(() => {
  return getExtendedPeriod({
    dateRef: internalValue,
    unit: 'month',
    minCountOfWeeks: MIN_COUNT_OF_WEEKS,
    utc: isUtc.value,
  })
})

watch(
  extendedPeriod,
  extendedPeriod => emits('update:period', { period: period.value, extendedPeriod }),
  { immediate: true },
)

defineExpose({
  sync: syncView,

  /** Moves the keyboard focus onto the calendar's tab stop (the selected day, today or the 1st) */
  focus: () => {
    view.value = 'days'
    nextTick(() => calendarEl.value?.focus())
  },
})
</script>

<template>
  <div
    data-slot="date-picker"
    :data-view="view"
    class="date-picker"
    :class="theme.base({ class: ui.base })"
  >
    <!-- Shortcuts -->
    <slot
      v-if="shortcuts || $slots.shortcuts"
      name="shortcuts"
    />

    <div
      data-slot="main"
      :class="theme.main({ class: ui.main })"
    >
      <DatePickerNavigation
        v-model:view="view"
        :model-value="internalValue"
        :utc
        :ui
        @navigate="navigate"
        @year="inputYear"
      />

      <div
        data-slot="body"
        :class="theme.body({ class: ui.body })"
      >
        <DatePickerCalendar
          ref="calendarEl"
          :ui
          :month="navigationDate.toPlainYearMonth().toString()"
          :days="daysInPeriod"
          :days-count="daysCount"
          :excluded-days
          :utc
          :focused-date
          :events-by-day="eventsByDay"
          :is-selected="isSelected"
          :is-day-disabled="isDayDisabled"
          :style="{ visibility: view === 'days' ? 'visible' : 'hidden' }"
          :inert="view !== 'days'"
          :aria-hidden="view !== 'days'"
          @select="handleDaySelect"
          @focus-move="handleFocusMove"
          @update:focused-date="focusedDate = $event"
          @navigate="view === 'days' && navigate($event, 'month')"
        >
          <template
            v-if="$slots.day"
            #day="{ day }"
          >
            <slot
              name="day"
              :day
            />
          </template>
        </DatePickerCalendar>

        <DatePickerPeriodGrid
          v-if="view !== 'days'"
          :view
          :date="navigationDate"
          :years
          :utc
          :ui
          @select="view === 'months' ? selectMonth($event) : selectYear($event)"
          @navigate="navigate($event, 'year')"
        />
      </div>
    </div>

    <!-- Footer / Controls -->
    <div
      v-if="!noControls || $slots.controls"
      data-slot="controls"
      class="date-picker-controls"
      :class="theme.controls({ class: ui.controls })"
    >
      <slot name="controls" />

      <Btn
        v-if="!noControls"
        data-slot="today"
        data-onboarding="date-picker-today"
        size="sm"
        no-uppercase
        :class="theme.today({ class: ui.today })"
        :label="$t('general.today')"
        @click="handleSelectToday"
      />
    </div>
  </div>
</template>
