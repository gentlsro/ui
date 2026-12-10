<script setup lang="ts" vapor>
// Types
import type { IDatePickerProps } from './types/datepicker-props.type'
import type { DayEvent } from './types/DayEvent.type'
import type { DayEnum } from '#layers/utilities/app/enums/day.enum'

// Behavior
import { getCalendarDateString, getShownDateString } from './functions/datepicker-calendar-date'
import { getTodayValue, useDatePickerView } from './functions/useDatePickerView'
import { useDatePickerSelection } from './functions/useDatePickerSelection'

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

// Monday, as `getExtendedPeriod` lays the weeks out
const WEEK_STARTS_ON = 1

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
  selectedDates,
  isDateDisabled,
  setSelectedDates,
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

const calendarEl = useTemplateRef('calendarEl')

// `sync` gives the calendar a new key: its tab stop goes back to the selected
// day, today or the 1st, without moving the focus
const calendarKey = ref(0)

// The month shown, as ui-sdk's calendar reads it (`YYYY-MM`)
const shownMonth = computed(() => navigationDate.value.toPlainYearMonth().toString())

// The browser's calendar date (the server's while hydrating), in a `utc` picker too: see `Day.isToday`
const todayString = computed(() => getCalendarDateString(undefined, timeZone.value))

// A key moved the focus into another month, or a day of another month was pressed
function handleMonthChange(month: string) {
  internalValue.value = Temporal.PlainDate.from(`${month}-01`)
}

// The date the last selection change picked: the press that made it must not
// commit it a second time
let changedTo: string | undefined

function handleValueChange(dates: string[]) {
  changedTo = dates.find(date => !selectedDates.value.includes(date))
  setSelectedDates(dates)
}

// ui-sdk does not report a press on the selected day of a single picker; commit
// it again, so a parent that closes on a pick (`autoClose`) closes
function handlePick(date: string) {
  const isRepick = !props.multi && changedTo !== date && selectedDates.value.includes(date)

  changedTo = undefined

  if (isRepick) {
    setSelectedDates([date])
  }
}

const isTodayDisabled = computed(() => {
  const todayDate = getTodayValue({ utc: props.utc, timeZone: timeZone.value })
  const isExcluded = excludedDays.value.includes((todayDate.dayOfWeek % 7) as DayEnum)

  return isExcluded || isDateDisabled(todayDate.toString())
})

function handleSelectToday() {
  if (isTodayDisabled.value) {
    return
  }

  const todayDate = getCalendarDateValue(undefined, { utc: props.utc })

  view.value = 'days'
  internalValue.value = startOf(todayDate, 'month')
  selectToday()
}

function syncView() {
  calendarKey.value++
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
          :key="calendarKey"
          :ui
          :month="shownMonth"
          :days="daysInPeriod"
          :days-count="daysCount"
          :excluded-days
          :utc
          :multi
          :value="selectedDates"
          :today="todayString"
          :week-starts-on="WEEK_STARTS_ON"
          :events-by-day="eventsByDay"
          :is-date-disabled="isDateDisabled"
          :style="{ visibility: view === 'days' ? 'visible' : 'hidden' }"
          :inert="view !== 'days'"
          :aria-hidden="view !== 'days'"
          @update:value="handleValueChange"
          @update:month="handleMonthChange"
          @pick="handlePick"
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

    <!-- Footer / Controls: the shortcuts sit on the left, `Today` on the right -->
    <div
      v-if="!noControls || $slots.controls || $slots.shortcuts"
      data-slot="controls"
      class="date-picker-controls"
      :class="theme.controls({ class: ui.controls })"
    >
      <div
        v-if="$slots.shortcuts"
        data-slot="shortcuts"
        :class="theme.shortcuts({ class: ui.shortcuts })"
      >
        <slot name="shortcuts" />
      </div>

      <slot name="controls" />

      <Btn
        v-if="!noControls"
        data-slot="today"
        data-onboarding="date-picker-today"
        size="sm"
        no-uppercase
        :disabled="isTodayDisabled"
        :class="theme.today({ class: ui.today })"
        :label="$t('general.today')"
        @click="handleSelectToday"
      />
    </div>
  </div>
</template>
