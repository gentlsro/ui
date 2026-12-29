<script setup lang="ts">
import type { SpanAction } from '@ui-sdk/core'

// Types
import type { IEventCalendarProps } from './types/event-calendar-props.type'
import type {
  EventCalendarView,
  IEventCalendarChange,
  IEventCalendarDay,
  IEventCalendarEvent,
  IEventCalendarResource,
} from './types/event-calendar-event.type'

// Functions
import { createEventCalendarContext, provideEventCalendarContext } from './functions/useEventCalendarContext'

// Theme
import { eventCalendarTheme } from './event-calendar.theme'

const props = withDefaults(defineProps<IEventCalendarProps>(), {
  ...getComponentProps('eventCalendar'),
})

const emits = defineEmits<{
  (e: 'change', payload: IEventCalendarChange): void
  (e: 'eventClick', event: IEventCalendarEvent, nativeEvent: Event): void
}>()

defineSlots<{
  'header'?: (props: {
    title: string
    view: EventCalendarView
    views: EventCalendarView[]
    days: Temporal.PlainDate[]
    bookedMinutes: number
    setView: (view: EventCalendarView) => void
    previous: () => void
    next: () => void
    goToday: () => void
  }) => any
  'event'?: (props: {
    event: IEventCalendarEvent | undefined
    start: Temporal.ZonedDateTime
    end: Temporal.ZonedDateTime
    timeLabel: string

    /** Too short for more than one line: title and time sit side by side */
    compact: boolean
    action: SpanAction | undefined
  }) => any
  /**
   * An hour with more events at once than its day has room for, in the vertical hours: it stands for all of them, over
   * the day's width. Without it, they get as narrow as it takes
   */
  'crowded-hour'?: (props: { day: Temporal.PlainDate, start: Temporal.ZonedDateTime, end: Temporal.ZonedDateTime, events: IEventCalendarEvent[] }) => any
  /** Replace the month cell, including its number and event bars. */
  'month-day'?: (props: { day: Temporal.PlainDate, date: string, outside: boolean }) => any
  /** In day, days and week views, render whole rows under the dates instead of the hour scale. */
  'day-rows'?: (props: { dates: string[] }) => any
  /** Column heading for the custom day-rows grid. */
  'day-header'?: (props: { day: Temporal.PlainDate, date: string, weekday: string }) => any
  /** What a column of the vertical hours is headed by: a day, or a resource in the resources view */
  'column-header'?: (props: { day: Temporal.PlainDate, date: string, resource: IEventCalendarResource | undefined }) => any
  /** The heading over neighbouring resources with the same `group`, in the resources view */
  'group-header'?: (props: { group: string, resources: IEventCalendarResource[] }) => any
  /** The corner over the hours' labels */
  'corner'?: () => any
  'day-start'?: (props: IEventCalendarDay) => any
  'day-end'?: (props: IEventCalendarDay) => any
  'footer'?: (props: { bookedMinutes: number, events: IEventCalendarEvent[] }) => any
}>()

// Utils
const mergedProps = computed(() => getComponentMergedProps('eventCalendar', props))
const ui = computed(() => mergedProps.value.ui)

// Layout
const model = defineModel<IEventCalendarEvent[]>()
const dateModel = defineModel<Datetime>('date')
const viewModel = defineModel<EventCalendarView>('view')
const view = computed<EventCalendarView>({
  get: () => viewModel.value ?? 'week',
  set: value => viewModel.value = value,
})

const context = createEventCalendarContext({
  props: props as typeof props & { step: number, startHour: number, endHour: number },
  model,
  dateModel,
  view,
  ui,
  emit: {
    change: payload => emits('change', payload),
    eventClick: (event, nativeEvent) => emits('eventClick', event, nativeEvent),
  },
})

provideEventCalendarContext(context)

const { anchor, timeZone, formatDay } = context

// Range ~ the days each view shows
const excluded = computed(() => new Set<number>(props.excludedDays ?? []))

function isShownDay(day: Temporal.PlainDate) {
  // Temporal's `dayOfWeek` is 1 (Monday) to 7 (Sunday), DayEnum's Sunday is 0
  return !excluded.value.has(day.dayOfWeek % 7)
}

function startOfWeek(day: Temporal.PlainDate) {
  return day.subtract({ days: (day.dayOfWeek % 7 - (props.weekStartsOn ?? 1) + 7) % 7 })
}

function daysFrom(start: Temporal.PlainDate, count: number) {
  return Array.from({ length: Math.max(1, Math.floor(count)) }, (_, index) => start.add({ days: index }))
}

/** How many days the arrows move by, for the views counted in days */
const stepDays = computed(() => {
  switch (view.value) {
    case 'day':
    case 'resources':
      return 1
    case 'days':
      return Math.max(1, Math.floor(props.days ?? 3))
    case 'timeline':
      return Math.max(1, Math.floor(props.timelineDays ?? 1))
    default:
      return 7
  }
})

const days = computed(() => {
  switch (view.value) {
    case 'day':
    case 'resources':
      return [anchor.value]
    case 'days': {
      const shown = daysFrom(anchor.value, stepDays.value).filter(isShownDay)

      return shown.length ? shown : [anchor.value]
    }
    case 'timeline':
      return daysFrom(anchor.value, stepDays.value)
    default: {
      const shown = daysFrom(startOfWeek(anchor.value), 7).filter(isShownDay)

      return shown.length ? shown : [anchor.value]
    }
  }
})

const month = computed(() => anchor.value.toPlainYearMonth())

const weeks = computed(() => {
  const first = startOfWeek(month.value.toPlainDate({ day: 1 }))
  const last = month.value.toPlainDate({ day: month.value.daysInMonth })
  const result: Temporal.PlainDate[][] = []

  for (let start = first; Temporal.PlainDate.compare(start, last) <= 0; start = start.add({ days: 7 })) {
    const week = daysFrom(start, 7).filter(isShownDay)

    result.push(week.length ? week : daysFrom(start, 7))
  }

  return result
})

/** The first and last day the view shows */
const range = computed(() => {
  if (view.value === 'month') {
    return { first: weeks.value[0]![0]!, last: weeks.value.at(-1)!.at(-1)! }
  }

  return { first: days.value[0]!, last: days.value.at(-1)! }
})

function move(direction: number) {
  dateModel.value = view.value === 'month'
    ? month.value.add({ months: direction }).toPlainDate({ day: 1 })
    : anchor.value.add({ days: direction * stepDays.value })
}

function goToday() {
  dateModel.value = today(timeZone.value)
}

function setView(next: EventCalendarView) {
  view.value = next
}

// Views
const views = computed<EventCalendarView[]>(() => {
  return props.views ?? (props.resources?.length ? ['day', 'week', 'month', 'timeline'] : ['day', 'week', 'month'])
})

const viewButtons = computed(() => views.value.map(value => ({
  value,
  label: viewLabel(value),
})))

function viewLabel(value: EventCalendarView) {
  switch (value) {
    case 'day':
      return $t('eventCalendar.views.day')
    case 'week':
      return $t('eventCalendar.views.week')
    case 'days':
      return $t('eventCalendar.views.days', { count: stepDays.value })
    case 'month':
      return $t('eventCalendar.views.month')
    case 'resources':
      return $t('eventCalendar.views.resources')
    default:
      return $t('eventCalendar.views.timeline')
  }
}

/**
 * The range, like `March 9 – March 13, 2026` or `March 2026`. Built from single dates rather than `formatRange`, whose
 * spacing differs between the server's and the browser's ICU, which would break hydration
 */
const title = computed(() => {
  if (view.value === 'month') {
    return formatDay(month.value.toPlainDate({ day: 1 }), { month: 'long', year: 'numeric' })
  }

  const first = days.value[0]!
  const last = days.value.at(-1)!
  const full = formatDay(last, { day: 'numeric', month: 'long', year: 'numeric' })

  if (first.equals(last)) {
    return view.value === 'day' || view.value === 'timeline' || view.value === 'resources'
      ? formatDay(first, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
      : full
  }

  const start = first.year === last.year
    ? formatDay(first, { day: 'numeric', month: 'long' })
    : formatDay(first, { day: 'numeric', month: 'long', year: 'numeric' })

  return `${start} – ${full}`
})

const bookedMinutes = computed(() => {
  return context.bookedMinutes(
    range.value.first.toZonedDateTime(timeZone.value),
    range.value.last.add({ days: 1 }).toZonedDateTime(timeZone.value),
  )
})

const shownEvents = computed(() => context.itemsBetween(range.value.first, range.value.last).map(item => item.event))

// Styles
const theme = computed(() => eventCalendarTheme())
</script>

<template>
  <div
    data-slot="event-calendar"
    role="group"
    :aria-label="label ?? title"
    :data-view="view"
    :data-readonly="readonly ? '' : undefined"
    :class="theme.base({ class: ui?.base })"
    @touchmove="context.keepHold"
    @contextmenu="context.blockTouchMenu"
  >
    <!-- Header -->
    <slot
      v-if="!noHeader"
      name="header"
      :title
      :view
      :views
      :days
      :booked-minutes
      :set-view
      :previous="() => move(-1)"
      :next="() => move(1)"
      :go-today
    >
      <div
        data-slot="header"
        :class="theme.header({ class: ui?.header })"
      >
        <span
          data-slot="title"
          :class="theme.title({ class: ui?.title })"
          aria-live="polite"
        >
          {{ title }}
        </span>

        <ButtonGroup
          v-if="views.length > 1"
          v-model="view"
          data-slot="views"
          variant="segmented"
          :buttons="viewButtons"
          :class="theme.views({ class: ui?.views })"
        />

        <div
          data-slot="nav"
          :class="theme.nav({ class: ui?.nav })"
        >
          <Btn
            size="sm"
            no-uppercase
            :label="$t('general.today')"
            data-event-calendar-today
            @click="goToday"
          />

          <Btn
            size="auto"
            :class="theme.navBtn({ class: ui?.navBtn })"
            icon="i-lucide:chevron-left size-5"
            :aria-label="$t('eventCalendar.previous')"
            data-event-calendar-previous
            @click="move(-1)"
          />

          <Btn
            size="auto"
            :class="theme.navBtn({ class: ui?.navBtn })"
            icon="i-lucide:chevron-right size-5"
            :aria-label="$t('eventCalendar.next')"
            data-event-calendar-next
            @click="move(1)"
          />
        </div>
      </div>
    </slot>

    <!-- View -->
    <EventCalendarMonth
      v-if="view === 'month'"
      :key="month.toString()"
      :weeks
      :month
    >
      <template
        v-if="$slots['month-day']"
        #month-day="slotProps"
      >
        <slot
          name="month-day"
          v-bind="slotProps"
        />
      </template>
      <template
        v-if="$slots.event"
        #event="slotProps"
      >
        <slot
          name="event"
          v-bind="slotProps"
        />
      </template>
    </EventCalendarMonth>

    <EventCalendarTimeline
      v-else-if="view === 'timeline'"
      :days
    >
      <template
        v-if="$slots.event"
        #event="slotProps"
      >
        <slot
          name="event"
          v-bind="slotProps"
        />
      </template>
    </EventCalendarTimeline>

    <div
      v-else-if="$slots['day-rows']"
      data-slot="body"
      :class="theme.body({ class: ui?.body })"
    >
      <div
        data-slot="grid"
        :class="theme.grid({ class: ui?.grid })"
        :style="{ '--days': days.length }"
      >
        <div
          aria-hidden="true"
          :class="theme.corner({ class: ['top-0', ui?.corner] })"
        />
        <template
          v-for="day in days"
          :key="day.toString()"
        >
          <slot
            name="day-header"
            :day
            :date="day.toString()"
            :weekday="formatDay(day, { weekday: 'short' })"
          >
            <div
              data-slot="day-header"
              :data-today="day.toString() === context.todayKey.value ? '' : undefined"
              :class="theme.dayHeader({ class: ['sticky top-0 z-20', ui?.dayHeader] })"
            >
              <span :class="theme.dayHeaderName({ class: ui?.dayHeaderName })">
                {{ formatDay(day, { weekday: 'short' }) }}
              </span>
              <span :class="theme.dayHeaderNumber({ class: ui?.dayHeaderNumber })">
                {{ day.day }}
              </span>
            </div>
          </slot>
        </template>
        <slot
          name="day-rows"
          :dates="days.map(day => day.toString())"
        />
      </div>
    </div>

    <EventCalendarHours
      v-else
      :key="`${orientation}-${view === 'resources'}`"
      :days
      :by-resource="view === 'resources'"
    >
      <template
        v-if="$slots.corner"
        #corner
      >
        <slot name="corner" />
      </template>
      <template
        v-if="$slots['column-header']"
        #column-header="slotProps"
      >
        <slot
          name="column-header"
          v-bind="slotProps"
        />
      </template>
      <template
        v-if="$slots['group-header']"
        #group-header="slotProps"
      >
        <slot
          name="group-header"
          v-bind="slotProps"
        />
      </template>
      <template
        v-if="$slots['day-start']"
        #day-start="slotProps"
      >
        <slot
          name="day-start"
          v-bind="slotProps"
        />
      </template>
      <template
        v-if="$slots['day-end']"
        #day-end="slotProps"
      >
        <slot
          name="day-end"
          v-bind="slotProps"
        />
      </template>
      <template
        v-if="$slots['crowded-hour']"
        #crowded-hour="slotProps"
      >
        <slot
          name="crowded-hour"
          v-bind="slotProps"
        />
      </template>
      <template
        v-if="$slots.event"
        #event="slotProps"
      >
        <slot
          name="event"
          v-bind="slotProps"
        />
      </template>
    </EventCalendarHours>

    <!-- Footer -->
    <div
      v-if="$slots.footer"
      data-slot="footer"
      :class="theme.footer({ class: ui?.footer })"
    >
      <slot
        name="footer"
        :booked-minutes
        :events="shownEvents"
      />
    </div>

    <!-- Only editable events reference these descriptions. Keep them out of the calendar's reading order. -->
    <span
      :id="`${context.uid}-hint-y`"
      hidden
    >
      {{ $t('eventCalendar.keyboardHint') }}{{ deletable ? ` ${$t('eventCalendar.deleteHint')}` : '' }}
    </span>
    <span
      :id="`${context.uid}-hint-x`"
      hidden
    >
      {{ $t('eventCalendar.keyboardHintX') }}{{ deletable ? ` ${$t('eventCalendar.deleteHint')}` : '' }}
    </span>
  </div>
</template>
