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

// Constants
import { DATE_PICKER_DEFAULT_PROPS } from './constants/datepicker-default-props.constant'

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

function handleSelectToday() {
  const today = getCalendarDateValue($date(), { utc: props.utc })

  view.value = 'days'
  internalValue.value = today.startOf('month')
  selectToday()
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

// Styles
const containerClass = computed(() => {
  return mergedProps.value?.ui?.containerClass?.({
    defaults: DATE_PICKER_DEFAULT_PROPS.ui.containerClass(),
  })
})

const containerStyle = computed(() => {
  return mergedProps.value?.ui?.containerStyle?.()
})

const daysGridClass = computed(() => {
  return mergedProps.value?.ui?.daysGridClass?.({
    defaults: DATE_PICKER_DEFAULT_PROPS.ui.daysGridClass(),
  })
})

const daysGridStyle = computed(() => {
  return mergedProps.value?.ui?.daysGridStyle?.()
})

const controlsClass = computed(() => {
  return mergedProps.value?.ui?.controlsClass?.({
    defaults: DATE_PICKER_DEFAULT_PROPS.ui.controlsClass(),
  })
})

const controlsStyle = computed(() => {
  return mergedProps.value?.ui?.controlsStyle?.()
})

defineExpose({ sync })
</script>

<template>
  <div
    class="date-picker"
    :class="containerClass"
    :style="containerStyle"
  >
    <!-- Shortcuts -->
    <slot
      v-if="shortcuts || $slots.shortcuts"
      name="shortcuts"
    />

    <div
      flex="~ 1 col grow"
      overflow="hidden"
    >
      <DatePickerNavigation
        v-model:view="view"
        :model-value="internalValue"
        :utc
        p="x-2 t-1"
        @navigate="navigate"
        @year="inputYear"
      />

      <div class="date-picker-body">
        <DatePickerCalendar
          :ui="mergedProps.ui"
          :month="navigationDate.format('YYYY-MM')"
          :days="daysInPeriod"
          :days-count="daysCount"
          :utc
          :events-by-day="eventsByDay"
          :is-selected="isSelected"
          :is-day-disabled="isDayDisabled"
          :grid-class="daysGridClass"
          :grid-style="daysGridStyle"
          :style="{ visibility: view === 'days' ? 'visible' : 'hidden' }"
          :inert="view !== 'days'"
          :aria-hidden="view !== 'days'"
          @select="handleDaySelect"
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
          @select="view === 'months' ? selectMonth($event) : selectYear($event)"
          @navigate="navigate($event, 'year')"
        />
      </div>
    </div>

    <!-- Footer / Controls -->
    <div
      v-if="!noControls || $slots.controls"
      class="date-picker-controls"
      :class="controlsClass"
      :style="controlsStyle"
    >
      <slot name="controls" />

      <Btn
        v-if="!noControls"
        data-onboarding="date-picker-today"
        size="sm"
        m="l-auto"
        no-uppercase
        :label="$t('general.today')"
        @click="handleSelectToday"
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.date-picker,
.date-picker :deep(input),
.date-picker :deep(button) {
  font-variant-numeric: tabular-nums;
}

.date-picker {
  width: min(90vw, 400px);
  max-width: 100%;
}

.date-picker-body {
  display: grid;

  > * {
    grid-area: 1 / 1;
  }
}
</style>
