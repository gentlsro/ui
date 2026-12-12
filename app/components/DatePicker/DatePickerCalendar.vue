<script setup lang="ts">
// VDOM, not Vapor: ui-sdk's parts bind their elements through vnode hooks and
// refuse a Vapor setup (see `Selector/SelectorCombobox.vue`)
import { mergeProps } from 'vue'
import {
  Calendar,
  CalendarDay,
  CalendarGrid,
  createCalendarController,
} from '@ui-sdk/vue/calendar'

// Types
import type { CalendarValue } from '@ui-sdk/vue/calendar'
import type { DayEvent } from './types/DayEvent.type'
import type { IDatePickerUi } from './date-picker.theme'

// Models
import type { Day } from '#layers/utilities/app/models/day.model'
import type { DayEnum } from '#layers/utilities/app/enums/day.enum'

// Theme
import { datePickerTheme } from './date-picker.theme'

type IProps = {
  ui?: IDatePickerUi

  /** The month shown (`YYYY-MM`) */
  month: string

  /** The days of the six weeks shown, as `getDaysInPeriod` builds them: weekend, holiday and edge flags, and the `day` slot's value */
  days: Day[]
  daysCount: number
  excludedDays?: DayEnum[]
  utc?: boolean
  multi?: boolean

  /** The selected calendar dates (`YYYY-MM-DD`) */
  value: string[]

  /** Today (`YYYY-MM-DD`), in the zone the picker shows dates in */
  today: string
  weekStartsOn: number
  eventsByDay?: Record<string, DayEvent[]>
  isDateDisabled: (date: string) => boolean
}

const props = defineProps<IProps>()
const emits = defineEmits<{
  /** The selection changed: one date, or every selected date of a multi picker */
  'update:value': [value: string[]]

  /** The month shown should change (a key moved the focus there, or a day of another month was pressed) */
  'update:month': [month: string]

  /** A day was pressed or chosen with Enter or Space, even one that was already selected */
  'pick': [date: string]
  'navigate': [direction: number]
}>()

defineSlots<{
  day?: (props: { day: Day }) => any
}>()

const { formatDate } = useDateUtils()
const { currentLocaleCode } = useLocale()
const theme = datePickerTheme()
const controller = createCalendarController()

const daysByDate = computed(() => new Map(props.days.map(day => [day.dateString, day])))

// The month slides in from the side it comes from; a keyed grid replaces the
// old one at once, so two grids never hold the same day parts
const enterFrom = ref<'next' | 'previous'>()
watch(() => props.month, (month, previous) => {
  enterFrom.value = month > previous ? 'next' : 'previous'
})

const calendarValue = computed<CalendarValue>(() => {
  return props.multi ? props.value : (props.value[0] ?? null)
})

function handleValueChange(value: CalendarValue) {
  emits('update:value', Array.isArray(value) ? [...value] : value ? [value as string] : [])
}

function isExcluded(date: string) {
  return !!props.excludedDays?.includes((Temporal.PlainDate.from(date).dayOfWeek % 7) as DayEnum)
}

// Excluded weekdays have no cell: a key that lands on one keeps going the same
// way, and Home and End step back into the row
function handleFocusedChange(date: string, details: { cancel: () => void, event?: Event }) {
  if (!isExcluded(date)) {
    return
  }

  const event = details.event as KeyboardEvent | undefined
  const from = focusedDate.value
  const step = event?.key === 'Home'
    ? 1
    : event?.key === 'End'
      ? -1
      : from && date < from ? -1 : 1
  let next = Temporal.PlainDate.from(date)

  do {
    next = next.add({ days: step })
  } while (isExcluded(next.toString()))

  details.cancel()
  controller.focus(next.toString())
}

// Tracked for the excluded-days fallback below
const focusedDate = ref<string>()

/**
 * ui-sdk gives the tab stop to the selected day, today or the 1st. When that
 * day is an excluded weekday it has no cell, so the first shown day of the
 * month takes the Tab key instead
 */
const fallbackTabStop = computed(() => {
  if (!props.excludedDays?.length) {
    return undefined
  }

  const current = props.days.filter(day => !day.isNotCurrent)
  const preferred = current.find(day => props.value.includes(day.dateString))
    ?? current.find(day => day.dateString === props.today)
    ?? current[0]

  return preferred && isExcluded(preferred.dateString) ? current[0]?.dateString : undefined
})

function dayAttrs(cellDate: string) {
  const day = daysByDate.value.get(cellDate)

  return {
    'data-slot': 'day',
    'data-date': cellDate,
    'data-weekend': day?.isWeekend || undefined,
    'data-holiday': day?.isHoliday || undefined,
    'data-focused': focusedDate.value === cellDate || undefined,
    ...(fallbackTabStop.value === cellDate && focusedDate.value === undefined ? { tabindex: 0 } : {}),
    'class': theme.day({ class: props.ui?.day }),
    'onClick': () => emits('pick', cellDate),
    'onKeydown': (event: KeyboardEvent) => {
      if ((event.key === 'Enter' || event.key === ' ') && !event.altKey && !event.ctrlKey && !event.metaKey) {
        emits('pick', cellDate)
      }
    },
  }
}

// Swipe
const calendar = useTemplateRef('calendar')
let suppressClick = false

usePointerSwipe(calendar, {
  threshold: 50,
  onSwipeStart: () => suppressClick = false,
  onSwipe: () => suppressClick = true,
  onSwipeEnd(event, direction) {
    if (event.type === 'pointercancel') {
      return
    }

    if (direction === 'left' || direction === 'right') {
      emits('navigate', direction === 'left' ? 1 : -1)
    }
  },
})

function handleClick(event: MouseEvent) {
  // Pointer capture can produce a click on the starting day after a drag.
  if (suppressClick) {
    event.preventDefault()
    event.stopPropagation()
    suppressClick = false

    return
  }

  pickWithoutFocus(event)
}

/**
 * ui-sdk focuses a pressed day. A picker inside a DateInput keeps the focus in
 * the input while it is picked with the mouse, so a press that starts outside
 * the calendar picks through the controller, without moving the focus
 */
function pickWithoutFocus(event: MouseEvent) {
  const dayEl = (event.target as Element | null)?.closest<HTMLElement>('[data-slot="day"][data-date]')
  const date = dayEl?.dataset.date

  if (!date || calendar.value?.contains(document.activeElement)) {
    return
  }

  event.stopPropagation()

  const value = props.multi
    ? props.value.includes(date) ? props.value.filter(item => item !== date) : [...props.value, date].sort()
    : date

  if (controller.setValue(value, { reason: 'item-press', event }) || props.value.includes(date)) {
    emits('pick', date)
  }

  if (date.slice(0, 7) !== props.month) {
    controller.setMonth(date.slice(0, 7), { reason: 'item-press', event })
  }
}

function eventsOf(date: string) {
  return (props.eventsByDay?.[date] ?? []).map(event => {
    return typeof event === 'string' ? { color: event } as Pick<DayEvent, 'color' | 'icon'> : event
  })
}

function rowsOf(weeks: Array<Array<{ date: string, hidden?: boolean }>>) {
  return weeks.map(week => week.filter(cell => !isExcluded(cell.date)))
}

defineExpose({
  /** Moves the keyboard focus onto the tab stop (the focused, selected or today's day, or the 1st) */
  focus: () => {
    const fallback = fallbackTabStop.value

    if (fallback && focusedDate.value === undefined) {
      calendar.value?.querySelector<HTMLElement>(`[data-date="${fallback}"]`)?.focus()
    } else {
      controller.focus()
    }
  },
})
</script>

<template>
  <div
    ref="calendar"
    class="contents"
    @click.capture="handleClick"
  >
    <Calendar
      :controller
      :mode="multi ? 'multiple' : 'single'"
      :value="calendarValue"
      :month
      :today
      :locale="currentLocaleCode"
      :week-starts-on="weekStartsOn"
      :unavailable="isDateDisabled"
      fixed-weeks
      show-outside-days
      :class="theme.calendar({ class: ui?.calendar })"
      :style="{ '--days': daysCount }"
      @value-change="handleValueChange"
      @month-change="month => emits('update:month', month)"
      @focused-change="(date, details) => {
        handleFocusedChange(date, details); if (!details.canceled) focusedDate = date
      }"
    >
      <!-- Weekday labels ~ each day's name holds its weekday, so they are not read out -->
      <div
        data-slot="weekdays"
        aria-hidden="true"
        :class="theme.weekdays({ class: ui?.weekdays })"
      >
        <div
          v-for="(day, dayIdx) in days.slice(0, daysCount)"
          :key="dayIdx"
          data-slot="weekday"
          :class="theme.weekday({ class: ui?.weekday })"
        >
          {{ formatDate(day.dateValue, utc ? 'utcDayShort' : 'dayShort') }}
        </div>
      </div>

      <div
        data-slot="months"
        :class="theme.months({ class: ui?.months })"
      >
        <CalendarGrid :key="month">
          <template #render="{ props: gridProps, state: grid }">
            <div
              v-bind="mergeProps(gridProps, {
                'data-slot': 'grid',
                'data-onboarding': 'date-picker-days',
                'data-month': month,
                'data-enter': enterFrom,
                'class': theme.grid({ class: ui?.grid }),
              })"
            >
              <div
                v-for="week in rowsOf(grid.weeks)"
                :key="week[0]?.date"
                role="row"
                data-slot="week"
                :class="theme.week({ class: ui?.week })"
              >
                <CalendarDay
                  v-for="cell in week"
                  :key="cell.date"
                  :value="cell.date"
                >
                  <template #render="{ props: partProps }">
                    <button
                      type="button"
                      v-bind="mergeProps(partProps, dayAttrs(cell.date))"
                    >
                      <slot
                        v-if="daysByDate.get(cell.date)"
                        name="day"
                        :day="daysByDate.get(cell.date)!"
                      />

                      <!-- Edge ~ the month's short name on its first and last day -->
                      <span
                        v-if="daysByDate.get(cell.date)?.isEdge.start.month || daysByDate.get(cell.date)?.isEdge.end.month"
                        data-slot="edge"
                        aria-hidden="true"
                        :class="theme.edge({ class: ui?.edge })"
                      >
                        {{ formatDate(daysByDate.get(cell.date)!.dateValue, utc ? 'utcMonthShort' : 'monthShort') }}
                      </span>

                      <span
                        data-slot="day-number"
                        :class="theme.dayNumber({ class: ui?.dayNumber })"
                      >
                        <span
                          data-slot="day-no"
                          :class="theme.dayNo({ class: ui?.dayNo })"
                        >
                          {{ Number(cell.date.slice(8)) }}
                        </span>
                      </span>

                      <!-- Events -->
                      <span
                        v-if="eventsByDay?.[cell.date]?.length"
                        data-slot="events"
                        :class="theme.events({ class: ui?.events })"
                      >
                        <span :class="theme.eventsContainer({ class: ui?.eventsContainer })">
                          <span
                            v-for="(event, idx) in eventsOf(cell.date)"
                            :key="idx"
                            data-slot="event"
                            :class="[theme.event({ class: ui?.event }), event.color, event.icon || 'i-material-symbols:circle']"
                          />
                        </span>
                      </span>
                    </button>
                  </template>
                </CalendarDay>
              </div>
            </div>
          </template>
        </CalendarGrid>
      </div>
    </Calendar>
  </div>
</template>

<style scoped>
[data-slot='grid'][data-enter] {
  animation: 240ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

[data-slot='grid'][data-enter='next'] {
  animation-name: month-enter-next;
}

[data-slot='grid'][data-enter='previous'] {
  animation-name: month-enter-previous;
}

@keyframes month-enter-next {
  from {
    transform: translateX(30%);
    opacity: 0;
  }
}

@keyframes month-enter-previous {
  from {
    transform: translateX(-30%);
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  [data-slot='grid'][data-enter] {
    animation: none;
  }
}
</style>
