<script setup lang="ts" vapor>
// Types
import type { DayEvent } from './types/DayEvent.type'
import type { IDatePickerUi } from './date-picker.theme'

// Models
import type { Day } from '#layers/utilities/app/models/day.model'
import type { DayEnum } from '#layers/utilities/app/enums/day.enum'

// Theme
import { datePickerTheme } from './date-picker.theme'

type IProps = {
  ui?: IDatePickerUi
  month: string
  days: Day[]
  daysCount: number
  excludedDays?: DayEnum[]
  utc?: boolean

  /** The calendar date (`YYYY-MM-DD`) a key or a click last moved the focus to */
  focusedDate?: string
  eventsByDay?: Record<string, DayEvent[]>
  isSelected: (day: Day) => boolean
  isDayDisabled: (day: Day) => boolean | undefined
}

const props = defineProps<IProps>()
const emits = defineEmits<{
  'select': [day: Day, event: MouseEvent | KeyboardEvent]
  'navigate': [direction: number]

  /** A key moved the focus to this date, maybe in another month */
  'focusMove': [date: string]
  'update:focusedDate': [date: string]
}>()

const { formatDate } = useDateUtils()
const { currentLocaleCode } = useLocale()
const theme = datePickerTheme()

const transitionName = ref('month-next')
watch(() => props.month, (month, previous) => {
  transitionName.value = month > previous ? 'month-next' : 'month-previous'
})

// Rows ~ the grid's rows are the weeks, `daysCount` days each
const weeks = computed(() => {
  const rows: Day[][] = []

  for (let index = 0; index < props.days.length; index += props.daysCount) {
    rows.push(props.days.slice(index, index + props.daysCount))
  }

  return rows
})

// A day's accessible name is its full date (`Tuesday 15 June 2026`): it holds the
// weekday the hidden header row shows and the day number the cell shows
const fullDate = computed(() => {
  return new Intl.DateTimeFormat(currentLocaleCode.value, { dateStyle: 'full', timeZone: 'UTC' })
})

function getDayLabel(day: Day) {
  const [year, month, date] = day.dateString.split('-').map(Number)

  return fullDate.value.format(Date.UTC(year!, month! - 1, date!))
}

/**
 * The one day of the grid that takes the Tab key (a roving tabindex): the day the
 * focus was moved to, else the selected day, today or the 1st of the month. Read
 * from the days only, so the server and the hydrating browser pick the same day
 */
const tabStop = computed(() => {
  const current = props.days.filter(day => !day.isNotCurrent)

  return current.find(day => day.dateString === props.focusedDate)
    ?? current.find(day => props.isSelected(day))
    ?? current.find(day => day.isToday)
    ?? current[0]
})

// Keys ~ the APG date grid: arrows by day and week, Page keys by month (with
// Shift by year), Home and End to the row's ends, Enter and Space select
const MOVES: Record<string, (date: Temporal.PlainDate, shift: boolean) => Temporal.PlainDate> = {
  ArrowLeft: date => date.subtract({ days: 1 }),
  ArrowRight: date => date.add({ days: 1 }),
  ArrowUp: date => date.subtract({ weeks: 1 }),
  ArrowDown: date => date.add({ weeks: 1 }),
  PageUp: (date, shift) => date.subtract(shift ? { years: 1 } : { months: 1 }),
  PageDown: (date, shift) => date.add(shift ? { years: 1 } : { months: 1 }),
}

const calendar = useTemplateRef('calendar')

function focusTabStop() {
  calendar.value
    ?.querySelector<HTMLElement>('[data-slot="grid"]:not([inert]) [data-focused]')
    ?.focus()
}

function moveFocus(date: string) {
  emits('focusMove', date)

  // The new month's grid renders in this flush; the old one turns inert and
  // drops its focus, so the new tab stop takes it right after
  nextTick(focusTabStop)
}

function handleKeydown(event: KeyboardEvent) {
  const focused = tabStop.value

  if (!focused) {
    return
  }

  // Handled here rather than by the button's click, so a key selects once; the
  // modifiers go along (Ctrl/Cmd toggles, Shift adds a range in a multi picker)
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    emits('select', focused, event)

    return
  }

  if (event.altKey || event.ctrlKey || event.metaKey) {
    return
  }

  const move = MOVES[event.key]

  if (move) {
    event.preventDefault()

    const current = Temporal.PlainDate.from(focused.dateString)
    let next = move(current, event.shiftKey)
    const step = Temporal.PlainDate.compare(next, current)

    // Excluded weekdays have no cell: keep going the same way
    while (props.excludedDays?.includes((next.dayOfWeek % 7) as DayEnum)) {
      next = next.add({ days: step })
    }

    moveFocus(next.toString())
  } else if (event.key === 'Home' || event.key === 'End') {
    event.preventDefault()

    const week = weeks.value.find(row => row.includes(focused))
    const edge = event.key === 'Home' ? week?.[0] : week?.at(-1)

    if (edge) {
      moveFocus(edge.dateString)
    }
  }
}

// Swipe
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
  }
}

function handleDayClick(day: Day, event: MouseEvent) {
  // WebKit does not focus a clicked button, so the tab stop follows the click itself
  emits('update:focusedDate', day.dateString)
  emits('select', day, event)
}

function eventsOf(day: Day) {
  return (props.eventsByDay?.[day.dateString] ?? []).map(event => {
    return typeof event === 'string' ? { color: event } as Pick<DayEvent, 'color' | 'icon'> : event
  })
}

defineExpose({
  focus: focusTabStop,
})
</script>

<template>
  <div
    ref="calendar"
    data-slot="calendar"
    :class="theme.calendar({ class: ui?.calendar })"
    :style="{ '--days': daysCount }"
    @click.capture="handleClick"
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
      <Transition
        :name="transitionName"
        @before-enter="el => el.removeAttribute('inert')"
        @before-leave="el => el.setAttribute('inert', '')"
      >
        <div
          :key="month"
          role="grid"
          data-slot="grid"
          data-onboarding="date-picker-days"
          :data-month="month"
          :class="theme.grid({ class: ui?.grid })"
          @keydown="handleKeydown"
        >
          <div
            v-for="week in weeks"
            :key="week[0]?.dateString"
            role="row"
            data-slot="week"
            :class="theme.week({ class: ui?.week })"
          >
            <button
              v-for="day in week"
              :key="day.dateString"
              type="button"
              role="gridcell"
              data-slot="day"
              :data-date="day.dateString"
              :data-today="day.isToday || undefined"
              :data-weekend="day.isWeekend || undefined"
              :data-holiday="day.isHoliday || undefined"
              :data-outside="day.isNotCurrent || undefined"
              :data-selected="isSelected(day) || undefined"
              :data-disabled="isDayDisabled(day) || undefined"
              :data-focused="day === tabStop || undefined"
              :tabindex="day === tabStop ? 0 : -1"
              :aria-label="getDayLabel(day)"
              :aria-selected="isSelected(day)"
              :aria-disabled="isDayDisabled(day) || undefined"
              :aria-current="day.isToday ? 'date' : undefined"
              :class="theme.day({ class: ui?.day })"
              @click="handleDayClick(day, $event)"
            >
              <slot
                name="day"
                :day
              />

              <!-- Edge ~ the month's short name on its first and last day -->
              <span
                v-if="day.isEdge.start.month || day.isEdge.end.month"
                data-slot="edge"
                aria-hidden="true"
                :class="theme.edge({ class: ui?.edge })"
              >
                {{ formatDate(day.dateValue, utc ? 'utcMonthShort' : 'monthShort') }}
              </span>

              <span
                data-slot="day-number"
                :class="theme.dayNumber({ class: ui?.dayNumber })"
              >
                <span
                  data-slot="day-no"
                  :class="theme.dayNo({ class: ui?.dayNo })"
                >
                  {{ day.dayOfMonth }}
                </span>
              </span>

              <!-- Events -->
              <span
                v-if="eventsByDay?.[day.dateString]?.length"
                data-slot="events"
                :class="theme.events({ class: ui?.events })"
              >
                <span :class="theme.eventsContainer({ class: ui?.eventsContainer })">
                  <span
                    v-for="(event, idx) in eventsOf(day)"
                    :key="idx"
                    data-slot="event"
                    :class="[theme.event({ class: ui?.event }), event.color, event.icon || 'i-ic:round-lens']"
                  />
                </span>
              </span>
            </button>
          </div>
        </div>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.month-next-enter-active,
.month-next-leave-active,
.month-previous-enter-active,
.month-previous-leave-active {
  transition:
    transform 240ms cubic-bezier(0.22, 1, 0.36, 1),
    opacity 240ms ease;
}

.month-next-leave-active,
.month-previous-leave-active {
  pointer-events: none;
}

.month-next-enter-from,
.month-previous-leave-to {
  transform: translateX(100%);
  opacity: 0;
}

.month-next-leave-to,
.month-previous-enter-from {
  transform: translateX(-100%);
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .month-next-enter-active,
  .month-next-leave-active,
  .month-previous-enter-active,
  .month-previous-leave-active {
    transition: none;
  }
}
</style>
