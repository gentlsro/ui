<script setup lang="ts" vapor>
import { stackSpans } from '@ui-sdk/core'
import type { Span, SpanAction, SpansReason } from '@ui-sdk/core'

// Types
import type { IEventCalendarProps } from './types/event-calendar-props.type'
import type {
  IEventCalendarChange,
  IEventCalendarEvent,
  IEventCalendarRange,
} from './types/event-calendar-event.type'

// Theme
import { colorStyle, colorVariant } from '../../theme/control'
import { eventCalendarTheme } from './event-calendar.theme'

// Functions
import { useEventCalendarSpans } from './functions/useEventCalendarSpans'

type CalendarSpan = Span & {
  /** The event the span shows; undefined while a new one is drawn */
  event?: IEventCalendarEvent

  /** The event runs past the shown hours or past midnight, so the span is only part of it and stays locked */
  clipped?: boolean
}

const props = withDefaults(defineProps<IEventCalendarProps>(), {
  ...getComponentProps('eventCalendar'),
})

const emits = defineEmits<{
  (e: 'change', payload: IEventCalendarChange): void
  (e: 'eventClick', event: IEventCalendarEvent, nativeEvent: Event): void
}>()

defineSlots<{
  header?: (props: {
    title: string
    days: Temporal.PlainDate[]
    bookedMinutes: number
    previous: () => void
    next: () => void
    goToday: () => void
  }) => any
  event?: (props: {
    event: IEventCalendarEvent | undefined
    start: Temporal.ZonedDateTime
    end: Temporal.ZonedDateTime
    timeLabel: string
    action: SpanAction | undefined
  }) => any
  footer?: (props: { bookedMinutes: number, events: IEventCalendarEvent[] }) => any
}>()

// Utils
const mergedProps = computed(() => getComponentMergedProps('eventCalendar', props))
const { currentLocaleCode } = useLocale()
const { localeUses24HourTime } = useDateUtils()
const uid = useId()

// The server's zone while hydrating its text, then the browser's
const displayTimeZone = useDisplayTimeZone()

const timeZone = computed(() => {
  return props.timeZone ?? (props.utc ? 'UTC' : displayTimeZone.value ?? localTimeZone())
})

// Layout
const model = defineModel<IEventCalendarEvent[]>()
const events = computed(() => model.value ?? [])
const dateModel = defineModel<Datetime>('date')
const bodyEl = useTemplateRef<HTMLElement>('bodyEl')
const isMounted = ref(false)

const isEditable = computed(() => !props.readonly)
const isCreatable = computed(() => isEditable.value && !!props.creatable)

const firstMinute = computed(() => clamp(Math.floor(props.startHour), 0, 23) * 60)
const lastMinute = computed(() => Math.max(clamp(Math.ceil(props.endHour), 1, 24) * 60, firstMinute.value + 60))
const hours = computed(() => (lastMinute.value - firstMinute.value) / 60)
const hourMarks = computed(() => Array.from({ length: hours.value }, (_, index) => firstMinute.value + index * 60))

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

// Range
const anchor = computed(() => {
  return toPlainDate(dateModel.value, { timeZone: timeZone.value }) ?? today(timeZone.value)
})

/**
 * The first day of the range: with 7 days, the `weekStartsOn` day on or before `date`; with any other count, `date`
 * itself, so the arrows move by whole ranges
 */
const rangeStart = computed(() => {
  if (props.days !== 7) {
    return anchor.value
  }

  // Temporal's `dayOfWeek` is 1 (Monday) to 7 (Sunday), DayEnum's Sunday is 0
  const back = (anchor.value.dayOfWeek % 7 - props.weekStartsOn + 7) % 7

  return anchor.value.subtract({ days: back })
})

const days = computed(() => {
  const count = Math.max(1, Math.floor(props.days))
  const excluded = new Set<number>(props.excludedDays ?? [])

  return Array.from({ length: count }, (_, index) => rangeStart.value.add({ days: index }))
    .filter(day => !excluded.has(day.dayOfWeek % 7))
})

const dayKeys = computed(() => days.value.map(day => day.toString()))
const todayKey = computed(() => today(timeZone.value).toString())

function move(direction: number) {
  dateModel.value = rangeStart.value.add({ days: direction * Math.max(1, Math.floor(props.days)) })
}

function goToday() {
  dateModel.value = today(timeZone.value)
}

// Formatting
const is12h = computed(() => {
  return props.hourFormat ? props.hourFormat === '12h' : !localeUses24HourTime()
})

/** A calendar day as a `Date` at UTC midnight, formatted in UTC, so no zone moves it to another day */
function utcDate(day: Temporal.PlainDate) {
  return new Date(Date.UTC(day.year, day.month - 1, day.day))
}

/** ICU versions differ in the spaces they write (narrow no-break before AM / PM, thin around dashes), so server and
 * browser text could differ: every formatted string uses plain spaces */
function plainSpaces(text: string) {
  return text.replace(/[\u00A0\u2009\u202F]/g, ' ')
}

function formatDay(day: Temporal.PlainDate, options: Intl.DateTimeFormatOptions) {
  return plainSpaces(
    new Intl.DateTimeFormat(currentLocaleCode.value, { ...options, timeZone: 'UTC' }).format(utcDate(day)),
  )
}

function formatMinutes(minutes: number, withMinutes = true) {
  const date = new Date(Date.UTC(2000, 0, 1, Math.floor(minutes / 60) % 24, minutes % 60))

  return plainSpaces(new Intl.DateTimeFormat(currentLocaleCode.value, {
    hour: 'numeric',
    minute: withMinutes || !is12h.value ? '2-digit' : undefined,
    hour12: is12h.value,
    timeZone: 'UTC',
  }).format(date))
}

function formatRange(start: number, end: number) {
  return `${formatMinutes(start)}–${formatMinutes(end)}`
}

/**
 * The range, like `March 9 – March 13, 2026`. Built from two dates rather than `formatRange`, whose spacing differs
 * between the server's and the browser's ICU, which would break hydration
 */
const title = computed(() => {
  const first = days.value[0]!
  const last = days.value.at(-1)!
  const full = formatDay(last, { day: 'numeric', month: 'long', year: 'numeric' })

  if (first.equals(last)) {
    return full
  }

  const start = first.year === last.year
    ? formatDay(first, { day: 'numeric', month: 'long' })
    : formatDay(first, { day: 'numeric', month: 'long', year: 'numeric' })

  return `${start} – ${full}`
})

function dayLabel(day: Temporal.PlainDate) {
  return formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })
}

function spanLabel(span: CalendarSpan) {
  const name = span.event?.title ?? $t('eventCalendar.newEvent')

  return `${name}, ${dayLabel(Temporal.PlainDate.from(span.track))}, ${formatRange(span.start, span.end)}`
}

// Events ~ spans: a span's track is its day (`YYYY-MM-DD`), its start and end are minutes from midnight
function toZoned(day: string, minutes: number) {
  const date = Temporal.PlainDate.from(day).add({ days: Math.floor(minutes / 1440) })
  const rest = minutes % 1440

  return date.toZonedDateTime({
    timeZone: timeZone.value,
    plainTime: new Temporal.PlainTime(Math.floor(rest / 60), rest % 60),
  })
}

const sourceSpans = computed<CalendarSpan[]>(() => {
  const shownDays = new Set(dayKeys.value)

  return events.value.flatMap(event => {
    const start = toZonedDateTime(event.start, { timeZone: timeZone.value })
    const end = toZonedDateTime(event.end, { timeZone: timeZone.value })

    if (!start || !end) {
      return []
    }

    const day = start.toPlainDate()
    const track = day.toString()

    if (!shownDays.has(track)) {
      return []
    }

    const startMinute = start.hour * 60 + start.minute
    // (minutes from this day's midnight, past 1440 for an event that runs into the next day)
    const endMinute = end.toPlainDate().since(day).days * 1440 + end.hour * 60 + end.minute
    const from = Math.max(startMinute, firstMinute.value)
    const to = Math.min(endMinute, lastMinute.value)

    if (to <= from) {
      return []
    }

    return [{
      id: String(event.id),
      track,
      start: from,
      end: to,
      event,
      clipped: from !== startMinute || to !== endMinute,
    }]
  })
})

/** Whether a span can't be moved, resized or deleted: read-only, a locked event, or one only partly shown */
function isLocked(span: CalendarSpan) {
  return !isEditable.value || !!span.event?.disabled || !!span.clipped
}

// Pointer and keyboard ~ `@ui-sdk/core`'s spans
let dragged = false

const { api, state, shown } = useEventCalendarSpans<CalendarSpan>(() => sourceSpans.value, {
  axis: 'y',
  min: () => firstMinute.value,
  max: () => lastMinute.value,
  step: () => Math.max(1, props.step),
  minSize: () => Math.max(1, props.minDuration ?? props.step),
  maxSize: () => props.maxDuration ?? Infinity,
  overlap: props.overlap,
  tracks: () => dayKeys.value,
  size: () => (isCreatable.value && props.defaultDuration > 0 ? props.defaultDuration : undefined),
  create: span => (isCreatable.value ? { ...span, id: generateUUID() } : null),
  disabled: isLocked,
  label: spanLabel,
  message: ({ type, label }) => {
    switch (type) {
      case 'draw':
        return $t('eventCalendar.added', { label })
      case 'delete':
        return $t('eventCalendar.deleted', { label })
      case 'cancel':
        return $t('eventCalendar.putBack', { label })
      default:
        return `${label}.`
    }
  },
  set: (value, details) => commit(value, details),
})

function commit(value: CalendarSpan[], details: { id: string, action: SpanAction, reason: SpansReason }) {
  const span = value.find(item => item.id === details.id)
  const previous = events.value.find(event => String(event.id) === details.id)

  if (details.action === 'delete') {
    if (!previous || !props.deletable) {
      return false
    }

    model.value = events.value.filter(event => event !== previous)
    emits('change', { action: 'delete', reason: details.reason, event: previous, previous })

    return true
  }

  if (!span) {
    return false
  }

  const range: IEventCalendarRange = {
    id: span.id,
    start: toZoned(span.track, span.start),
    end: toZoned(span.track, span.end),
  }

  if (details.action === 'draw') {
    const created = props.createEvent
      ? props.createEvent(range)
      : { id: range.id, title: $t('eventCalendar.newEvent'), start: range.start, end: range.end }

    if (!created) {
      return false
    }

    span.id = String(created.id)
    span.event = created
    model.value = [...events.value, created]
    emits('change', { action: 'draw', reason: details.reason, event: created })

    return true
  }

  if (!previous) {
    return false
  }

  const next = { ...previous, start: range.start, end: range.end }

  span.event = next
  model.value = events.value.map(event => (event === previous ? next : event))
  emits('change', { action: details.action, reason: details.reason, event: next, previous })

  return true
}

// A press that moved a span is not a click
watch(() => state.value.draft, draft => {
  if (draft) {
    dragged = true
  }
})

function handleSpanPointerdown(event: PointerEvent, id: string) {
  dragged = false
  api.spanPointerdown(event, id)
}

function handleSpanClick(event: MouseEvent, span: CalendarSpan) {
  if (dragged) {
    dragged = false

    return
  }

  if (span.event) {
    emits('eventClick', span.event, event)
  }
}

function handleSpanKeydown(event: KeyboardEvent, span: CalendarSpan) {
  if ((event.key === 'Enter' || event.key === ' ') && span.event) {
    event.preventDefault()
    emits('eventClick', span.event, event)

    return
  }

  if ((event.key === 'Delete' || event.key === 'Backspace') && !props.deletable) {
    return
  }

  if (api.keydown(event, span.id)) {
    event.preventDefault()
  }
}

function handleTrackPointerdown(event: PointerEvent, day: string) {
  if (isCreatable.value) {
    api.trackPointerdown(event, day)
  }
}

// Element binding ~ function refs, so each track and span joins the drag as it mounts and leaves as it unmounts
const bound = new Map<string, { el: Element, cleanup: () => void }>()

function bind(key: string, el: Element | null, join: (el: HTMLElement) => () => void) {
  const current = bound.get(key)

  if (current?.el === el) {
    return
  }

  // A span that moves to another day may mount its new element before the old one lets go, so a `null` unbinds only
  // once the patch is done and the bound element has really left the page
  if (!el) {
    nextTick(() => {
      const latest = bound.get(key)

      if (latest && !latest.el.isConnected) {
        latest.cleanup()
        bound.delete(key)
      }
    })

    return
  }

  current?.cleanup()

  if (el instanceof HTMLElement) {
    bound.set(key, { el, cleanup: join(el) })
  } else {
    bound.delete(key)
  }
}

function bindTrack(day: string, el: unknown) {
  bind(`track:${day}`, el as Element | null, element => api.bindTrack(element, day))
}

function bindSpan(id: string, el: unknown) {
  bind(`span:${id}`, el as Element | null, element => api.bindSpan(element, id))
}

onBeforeUnmount(() => {
  bound.forEach(({ cleanup }) => cleanup())
  bound.clear()
})

// A drag the window loses mid-way goes back
useEventListener(globalThis.window, 'blur', () => api.cancel())

// Render
const lanes = computed(() => stackSpans(shown.value))

const spansByDay = computed(() => {
  const result = new Map<string, CalendarSpan[]>()

  for (const span of shown.value) {
    result.set(span.track, [...(result.get(span.track) ?? []), span])
  }

  return result
})

const bookedMinutes = computed(() => {
  return sourceSpans.value.reduce((sum, span) => sum + span.end - span.start, 0)
})

const shownEvents = computed(() => sourceSpans.value.flatMap(span => (span.event ? [span.event] : [])))

const nowMinute = ref<number>()
let nowTimer: ReturnType<typeof setInterval> | undefined

function updateNow() {
  const current = now(timeZone.value)

  nowMinute.value = current.hour * 60 + current.minute
}

onMounted(() => {
  isMounted.value = true
  updateNow()
  nowTimer = setInterval(updateNow, 60_000)

  // Scroll to the given hour, the first event of the range, or the first hour
  const firstEvent = sourceSpans.value.reduce((min, span) => Math.min(min, span.start), Infinity)
  const hour = props.scrollToHour ?? (Number.isFinite(firstEvent) ? Math.floor(firstEvent / 60) : props.startHour)

  if (bodyEl.value) {
    bodyEl.value.scrollTop = Math.max(0, (hour * 60 - firstMinute.value) / 60 * props.hourHeight - 8)
  }
})

onBeforeUnmount(() => clearInterval(nowTimer))

const showNow = computed(() => {
  return !props.noNowIndicator
    && isMounted.value
    && nowMinute.value !== undefined
    && nowMinute.value >= firstMinute.value
    && nowMinute.value < lastMinute.value
})

// Styles
const theme = computed(() => eventCalendarTheme())

function eventClass(span: CalendarSpan) {
  return eventCalendarTheme({
    color: colorVariant(span.event?.color),
    variant: span.event?.variant ?? 'soft',
  }).event({ class: mergedProps.value.ui?.event })
}

const ui = computed(() => mergedProps.value.ui)
</script>

<template>
  <div
    data-slot="event-calendar"
    :class="theme.base({ class: ui?.base })"
    :style="{ '--days': days.length, '--hours': hours, '--hour-height': `${hourHeight}px` }"
    :data-readonly="readonly ? '' : undefined"
  >
    <!-- Header -->
    <slot
      v-if="!noHeader"
      name="header"
      :title
      :days
      :booked-minutes="bookedMinutes"
      :previous="() => move(-1)"
      :next="() => move(1)"
      :go-today="goToday"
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
            icon="i-majesticons:chevron-left size-5"
            :aria-label="$t('eventCalendar.previous')"
            data-event-calendar-previous
            @click="move(-1)"
          />

          <Btn
            size="auto"
            :class="theme.navBtn({ class: ui?.navBtn })"
            icon="i-majesticons:chevron-right size-5"
            :aria-label="$t('eventCalendar.next')"
            data-event-calendar-next
            @click="move(1)"
          />
        </div>
      </div>
    </slot>

    <!-- Body -->
    <div
      ref="bodyEl"
      data-slot="body"
      :class="theme.body({ class: ui?.body })"
    >
      <div
        data-slot="grid"
        role="group"
        :aria-label="label ?? title"
        :class="theme.grid({ class: ui?.grid })"
      >
        <!-- Day headers ~ each day's group carries its full name, so these are not read out -->
        <div
          aria-hidden="true"
          :class="theme.corner({ class: ui?.corner })"
        />

        <div
          v-for="day in days"
          :key="`header-${day.toString()}`"
          data-slot="day-header"
          aria-hidden="true"
          :data-today="day.toString() === todayKey ? '' : undefined"
          :class="theme.dayHeader({ class: ui?.dayHeader })"
        >
          <span>{{ formatDay(day, { weekday: 'short' }) }}</span>
          <span :class="theme.dayHeaderNumber({ class: ui?.dayHeaderNumber })">
            {{ day.day }}
          </span>
        </div>

        <!-- Hour labels -->
        <div
          data-slot="times"
          aria-hidden="true"
          :class="theme.times({ class: ui?.times })"
        >
          <div
            v-for="minute in hourMarks"
            :key="minute"
            data-slot="time"
            :class="theme.time({ class: ui?.time })"
          >
            <span class="block">{{ formatMinutes(minute, false) }}</span>
          </div>
        </div>

        <!-- Days -->
        <div
          v-for="(day, index) in days"
          :key="dayKeys[index]"
          :ref="el => bindTrack(dayKeys[index]!, el)"
          data-slot="day"
          role="group"
          :aria-label="dayLabel(day)"
          :data-day="dayKeys[index]"
          :data-today="dayKeys[index] === todayKey ? '' : undefined"
          :data-editable="isCreatable ? '' : undefined"
          :class="theme.day({ class: ui?.day })"
          @pointerdown="handleTrackPointerdown($event, dayKeys[index]!)"
        >
          <div
            v-for="span in spansByDay.get(dayKeys[index]!) ?? []"
            :key="span.id"
            v-bind="api.spanAttrs(state, span.id)"
            :style="api.spanStyle(span, lanes.get(span.id))"
            :class="theme.eventWrap({ class: ui?.eventWrap })"
          >
            <!-- (the focusable event is what joins the drag, so focus follows it to another day) -->
            <div
              :ref="el => bindSpan(span.id, el)"
              data-slot="event"
              role="button"
              tabindex="0"
              :aria-label="spanLabel(span)"
              :aria-describedby="isLocked(span) ? undefined : `${uid}-hint`"
              :data-event-id="span.id"
              :data-variant="span.event?.variant ?? 'soft'"
              :data-compact="(span.end - span.start) / 60 * hourHeight < 40 ? '' : undefined"
              :data-disabled="isLocked(span) ? '' : undefined"
              :class="eventClass(span)"
              :style="colorStyle(span.event?.color)"
              @pointerdown="handleSpanPointerdown($event, span.id)"
              @click="handleSpanClick($event, span)"
              @keydown="handleSpanKeydown($event, span)"
            >
              <slot
                name="event"
                :event="span.event"
                :start="toZoned(span.track, span.start)"
                :end="toZoned(span.track, span.end)"
                :time-label="formatRange(span.start, span.end)"
                :action="api.action(state, span.id)"
              >
                <span
                  data-slot="event-title"
                  :class="theme.eventTitle({ class: ui?.eventTitle })"
                >
                  {{ span.event?.title ?? $t('eventCalendar.newEvent') }}
                </span>
                <span
                  data-slot="event-time"
                  :class="theme.eventTime({ class: ui?.eventTime })"
                >
                  {{ formatRange(span.start, span.end) }}
                </span>
              </slot>

              <!-- Resize handles -->
              <template v-if="!isLocked(span)">
                <span
                  data-span-edge="start"
                  data-slot="edge"
                  aria-hidden="true"
                  :class="theme.edge({ class: ['top-0', ui?.edge] })"
                />
                <span
                  data-span-edge="end"
                  data-slot="edge"
                  aria-hidden="true"
                  :class="theme.edge({ class: ['bottom-0', ui?.edge] })"
                />
              </template>
            </div>
          </div>

          <!-- Now -->
          <div
            v-if="showNow && dayKeys[index] === todayKey"
            data-slot="now"
            aria-hidden="true"
            :class="theme.now({ class: ui?.now })"
            :style="{ top: `${((nowMinute! - firstMinute) / (lastMinute - firstMinute)) * 100}%` }"
          />
        </div>
      </div>
    </div>

    <!-- Footer -->
    <div
      v-if="$slots.footer"
      data-slot="footer"
      :class="theme.footer({ class: ui?.footer })"
    >
      <slot
        name="footer"
        :booked-minutes="bookedMinutes"
        :events="shownEvents"
      />
    </div>

    <span
      :id="`${uid}-hint`"
      class="sr-only"
    >
      {{ $t('eventCalendar.keyboardHint') }}{{ deletable ? ` ${$t('eventCalendar.deleteHint')}` : '' }}
    </span>
  </div>
</template>
