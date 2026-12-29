<script setup lang="ts">
import { stackSpans } from '@ui-sdk/core'
import type { Span, SpanAction, SpansReason } from '@ui-sdk/core'

// Types
import type { IEventCalendarDay, IEventCalendarEvent, IEventCalendarResource } from './types/event-calendar-event.type'

// Functions
import type { EventCalendarBarSpan } from './functions/event-calendar-bars'
import type { EventCalendarItem } from './functions/useEventCalendarContext'
import { barSpans, createBarCommit } from './functions/event-calendar-bars'
import { foldHours } from './functions/fold-hours'
import { useEventCalendarContext, useSpanBindings } from './functions/useEventCalendarContext'
import { useEventCalendarSpans } from './functions/useEventCalendarSpans'

// Theme
import { eventCalendarTheme } from './event-calendar.theme'

type HourSpan = Span & {
  item?: EventCalendarItem

  /** The event runs past the shown hours, so the span is only part of it and stays locked */
  clipped?: boolean

  /** The event, when a folded hour hides part of it: such a part stays locked too */
  whole?: HourSpan
}

const props = defineProps<{
  /** The days shown, one track each */
  days: Temporal.PlainDate[]

  /** The first day only, one track for each of the calendar's resources */
  byResource?: boolean
}>()

const slots = defineSlots<{
  'corner'?: () => any
  'column-header'?: (props: { day: Temporal.PlainDate, date: string, resource: IEventCalendarResource | undefined }) => any
  'group-header'?: (props: { group: string, resources: IEventCalendarResource[] }) => any
  'day-start'?: (props: IEventCalendarDay) => any
  'day-end'?: (props: IEventCalendarDay) => any
  'crowded-hour'?: (props: { day: Temporal.PlainDate, start: Temporal.ZonedDateTime, end: Temporal.ZonedDateTime, events: IEventCalendarEvent[] }) => any
  'event'?: (props: {
    event: IEventCalendarEvent | undefined
    start: Temporal.ZonedDateTime
    end: Temporal.ZonedDateTime
    timeLabel: string

    /** Too short for more than one line: title and time sit side by side */
    compact: boolean
    action: SpanAction | undefined
  }) => any
}>()

const context = useEventCalendarContext()
const { props: calendar, formatDay, formatMinutes, formatTimeRange, describe } = context
const ui = computed(() => context.ui.value)
const bodyEl = useTemplateRef<HTMLElement>('bodyEl')
const { bind } = useSpanBindings()

// createSpans binds its axis once. The parent remounts this view when orientation changes.
const horizontal = calendar.orientation === 'horizontal' && !props.byResource
const axis = horizontal ? 'x' : 'y'
const theme = eventCalendarTheme({ horizontal })
const BAR_HEIGHT = 24

// Hours
function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

const firstMinute = computed(() => clamp(Math.floor(calendar.startHour), 0, 23) * 60)
const lastMinute = computed(() => Math.max(clamp(Math.ceil(calendar.endHour), 1, 24) * 60, firstMinute.value + 60))
const hours = computed(() => (lastMinute.value - firstMinute.value) / 60)
const hourMarks = computed(() => Array.from({ length: hours.value }, (_, index) => firstMinute.value + index * 60))

// Columns (rows when horizontal) ~ a day each, or a resource each on one day; the key is the spans' track
const columns = computed(() => {
  if (!props.byResource) {
    return props.days.map(day => ({ key: day.toString(), day, date: day.toString(), resource: undefined, startsGroup: false }))
  }

  const day = props.days[0]!
  const resources = calendar.resources ?? []

  return resources.map((resource, index) => ({
    key: String(resource.id),
    day,
    date: day.toString(),
    resource: resource as IEventCalendarResource | undefined,
    startsGroup: index > 0 && resource.group !== resources[index - 1]!.group,
  }))
})

const columnByKey = computed(() => new Map(columns.value.map(column => [column.key, column])))

/** Neighbouring resources of one group, under its heading */
const groups = computed(() => {
  const result: { group: string, resources: IEventCalendarResource[] }[] = []

  for (const { resource, startsGroup } of columns.value) {
    if (!resource) {
      continue
    }

    if (startsGroup || !result.length) {
      result.push({ group: resource.group ?? '', resources: [] })
    }

    result.at(-1)!.resources.push(resource)
  }

  return result
})

function percentOf(minute: number) {
  return (minute - firstMinute.value) / (lastMinute.value - firstMinute.value) * 100
}

/** A resource's closures within the day's shown hours */
const closuresByKey = computed(() => new Map(columns.value.map(({ key, day, resource }) => {
  const midnight = day.toPlainDateTime()
  const minuteOf = (date: Datetime) => toZonedDateTime(date, { timeZone: context.timeZone.value })?.toPlainDateTime().since(midnight).total({ unit: 'minute' })

  return [key, (resource?.closures ?? []).flatMap(({ start, end, label }) => {
    const from = Math.max(minuteOf(start) ?? 0, firstMinute.value)
    const to = Math.min(minuteOf(end) ?? 0, lastMinute.value)

    return to > from ? [{ key: `${from}-${to}`, label, style: { top: `${percentOf(from)}%`, height: `${percentOf(to) - percentOf(from)}%` } }] : []
  })]
})))

const scaleEl = useTemplateRef<HTMLElement>('scaleEl')
const { width: scaleWidth } = useElementSize(scaleEl)
const ticks = computed(() => {
  // Always show both bounds. Leave enough room for the first and last labels, which align inward.
  const interval = Math.max(1, Math.ceil(60 * hours.value / Math.max(scaleWidth.value, 1)))

  const interior = hourMarks.value.filter((_, index) => index > 0 && index % interval === 0 && hours.value - index >= interval)

  return [firstMinute.value, ...interior, lastMinute.value]
})

const daySlots = computed<IEventCalendarDay[]>(() => props.days.map(day => ({
  day,
  events: context.itemsBetween(day, day).map(item => item.event),
  bookedMinutes: context.bookedMinutes(
    day.toZonedDateTime(context.timeZone.value),
    day.add({ days: 1 }).toZonedDateTime(context.timeZone.value),
  ),
})))

function toZoned(track: string, minutes: number) {
  const date = columnByKey.value.get(track)!.day.add({ days: Math.floor(minutes / 1440) })
  const rest = minutes % 1440

  return date.toZonedDateTime({
    timeZone: context.timeZone.value,
    plainTime: new Temporal.PlainTime(Math.floor(rest / 60), rest % 60),
  })
}

const visibleItems = computed(() => context.itemsBetween(props.days[0]!, props.days.at(-1)!))

// Timed events, those of the folded hours too ~ a span's track is its column's key (its day as `YYYY-MM-DD`, or its resource's ID), its start and end are minutes from midnight
const allHours = computed<HourSpan[]>(() => {
  return visibleItems.value.flatMap(item => {
    const track = props.byResource ? String(item.event.resourceId) : item.firstDay.toString()

    if (item.bar || !columnByKey.value.has(track)) {
      return []
    }

    const startMinute = item.start.hour * 60 + item.start.minute
    // (an event shorter than a minute keeps one, or it would round away and could not be opened)
    const endMinute = Math.max(startMinute + 1, item.end.toPlainDate().since(item.firstDay).days * 1440 + item.end.hour * 60 + item.end.minute)
    const from = Math.max(startMinute, firstMinute.value)
    const to = Math.min(endMinute, lastMinute.value)

    if (to <= from) {
      return []
    }

    return [{
      id: item.id,
      track,
      start: from,
      end: to,
      item,
      clipped: from !== startMinute || to !== endMinute,
    }]
  })
})

// Crowded hours ~ where the events would be too narrow to read, the `crowded-hour` slot stands for all of them
const MIN_EVENT_WIDTH = 60
const gridEl = useTemplateRef<HTMLElement>('gridEl')
const timesEl = useTemplateRef<HTMLElement>('timesEl')
const { width: gridWidth } = useElementSize(gridEl)
const { width: timesWidth } = useElementSize(timesEl)

const lanesThatFit = computed(() => {
  // (nothing folds until the days are measured)
  return slots['crowded-hour'] && !horizontal && !props.byResource && gridWidth.value
    ? Math.max(1, Math.floor((gridWidth.value - timesWidth.value) / columns.value.length / MIN_EVENT_WIDTH))
    : Infinity
})

const folded = computed(() => foldHours(allHours.value, lanesThatFit.value))
const hourSource = computed<HourSpan[]>(() => folded.value.spans)

const foldsByColumn = computed(() => Map.groupBy(
  folded.value.folds.map(({ track, start, spans }) => ({
    track,
    start: toZoned(track, start),
    end: toZoned(track, start + 60),
    events: spans.toSorted((a, b) => a.start - b.start).map(span => span.item!.event),
    style: { top: `${percentOf(start)}%`, height: `${percentOf(start + 60) - percentOf(start)}%` },
  })),
  fold => fold.track,
))

function isLocked(span: HourSpan) {
  return !!span.item?.locked || !!span.clipped || !!span.whole || !context.isEditable.value
}

function hourLabel(span: HourSpan) {
  const { day, resource } = columnByKey.value.get(span.track)!
  const { start, end } = span.whole ?? span

  return describe({ title: span.item?.event.title, firstDay: day, lastDay: day, startMinute: start, endMinute: end, resource })
}

const hourSpans = useEventCalendarSpans<HourSpan>(() => hourSource.value, {
  axis,
  min: () => firstMinute.value,
  max: () => lastMinute.value,
  step: () => Math.max(1, calendar.step),
  minSize: () => Math.max(1, calendar.minDuration ?? calendar.step),
  maxSize: () => calendar.maxDuration ?? Infinity,
  overlap: calendar.overlap,
  tracks: () => columns.value.map(column => column.key),
  allow: span => !isBlocked(span, span.track),
  size: () => (context.isCreatable.value && (calendar.defaultDuration ?? 0) > 0 ? calendar.defaultDuration : undefined),
  create: span => (context.isCreatable.value ? { ...span, id: generateUUID() } : null),
  disabled: isLocked,
  label: hourLabel,
  message: context.spansMessage,
  set: (value, details) => commitHours(value, details),
})

/** A resource the event may not move to */
function isBlocked({ item }: HourSpan, track: string) {
  const resource = columnByKey.value.get(track)?.resource

  return !!item && !!resource && !!calendar.canMoveTo && String(item.event.resourceId) !== track && !calendar.canMoveTo(item.event, resource)
}

/** The event being moved: the columns it may not go to fade */
const movedSpan = computed(() => {
  const draft = hourSpans.state.value.draft

  return draft?.action === 'move' ? draft.spans.find(span => span.id === draft.id) : undefined
})

function commitHours(value: HourSpan[], details: { id: string, action: SpanAction, reason: SpansReason }): boolean {
  const previous = hourSpans.state.value.spans.find(span => span.id === details.id)
  const span = value.find(item => item.id === details.id)

  if (details.action === 'delete') {
    return previous?.item ? context.remove(previous.item, details.reason) : false
  }

  if (!span) {
    return false
  }

  const range = { start: toZoned(span.track, span.start), end: toZoned(span.track, span.end), resourceId: columnByKey.value.get(span.track)?.resource?.id }

  if (details.action === 'draw') {
    const created = context.create({ id: span.id, allDay: false, ...range }, details.reason)

    if (created) {
      span.id = String(created.id)
    }

    return !!created
  }

  return previous?.item
    ? context.setTimes(previous.item, range, { action: details.action, reason: details.reason })
    : false
}

const hourLanes = computed(() => stackSpans(hourSpans.shown.value))

const hoursByColumn = computed(() => {
  const result = new Map<string, HourSpan[]>()

  for (const span of hourSpans.shown.value) {
    result.set(span.track, [...(result.get(span.track) ?? []), span])
  }

  return result
})

// All-day lane ~ one track (`all-day`) over the shown days; a span's start and end are column indexes
const ALL_DAY = 'all-day'

const barSource = computed(() => {
  return barSpans(visibleItems.value.filter(item => item.bar), props.days, ALL_DAY)
})

const barSpansApi = useEventCalendarSpans<EventCalendarBarSpan>(() => barSource.value, {
  axis: 'x',
  min: () => 0,
  max: () => props.days.length,
  step: () => 1,
  minSize: () => 1,
  tracks: () => [ALL_DAY],
  size: () => (context.isCreatable.value ? 1 : undefined),
  create: span => (context.isCreatable.value ? { ...span, id: generateUUID(), startsHere: true, endsHere: true } : null),
  disabled: span => !!span.item?.locked || !context.isEditable.value,
  label: barLabel,
  message: context.spansMessage,
  set: (value, details) => commitBars(value, details),
})

const commitBars = createBarCommit({
  context,
  columnsOf: () => props.days,
  before: () => barSpansApi.state.value.spans,
})

function barLabel(span: EventCalendarBarSpan) {
  // A bar cut by the range edge still names the event's own days
  const item = span.item
  const firstDay = span.startsHere || !item ? props.days[span.start]! : item.firstDay
  const lastDay = span.endsHere || !item ? props.days[span.end - 1] ?? firstDay : item.lastDay
  const timed = item && !item.allDay

  return describe({
    title: span.item?.event.title,
    firstDay,
    lastDay,
    startMinute: timed ? item.start.hour * 60 + item.start.minute : undefined,
    endMinute: timed ? item.end.hour * 60 + item.end.minute : undefined,
  })
}

const barLanes = computed(() => stackSpans(barSpansApi.shown.value))

const barLaneCount = computed(() => {
  return Math.max(1, ...[...barLanes.value.values()].map(lane => lane.lanes))
})

const showAllDay = computed(() => barSource.value.length > 0 || (context.isCreatable.value && !props.byResource))

function barStyle(span: EventCalendarBarSpan) {
  const lane = barLanes.value.get(span.id)?.lane ?? 0

  return `${barSpansApi.api.spanStyle(span)};top:${lane * BAR_HEIGHT + 2}px;height:${BAR_HEIGHT - 2}px`
}

function barTimeLabel(span: EventCalendarBarSpan) {
  if (!span.item || span.item.allDay) {
    return ''
  }

  return span.startsHere ? formatMinutes(span.item.start.hour * 60 + span.item.start.minute) : ''
}

// Interaction
watch(() => hourSpans.state.value.draft, draft => context.dragging(draft, { axis, root: bodyEl.value }))
watch(() => barSpansApi.state.value.draft, draft => context.dragging(draft, { axis: 'x', root: bodyEl.value }))

function handleKeydown(event: KeyboardEvent, span: { id: string, item?: EventCalendarItem }, api: { keydown: (event: KeyboardEvent, id: string) => boolean }) {
  if (context.keydown(event, span.item) && api.keydown(event, span.id)) {
    event.preventDefault()
  }
}

// A drag the window loses mid-way goes back
useEventListener(globalThis.window, 'blur', () => {
  hourSpans.api.cancel()
  barSpansApi.api.cancel()
})

// Now
const nowMinute = ref<number>()
let nowTimer: ReturnType<typeof setInterval> | undefined

function updateNow() {
  const current = now(context.timeZone.value)

  nowMinute.value = current.hour * 60 + current.minute
}

const showNow = computed(() => {
  return !calendar.noNowIndicator
    && nowMinute.value !== undefined
    && nowMinute.value >= firstMinute.value
    && nowMinute.value < lastMinute.value
})

/** How much of the hours is over, shaded in the resources view */
const pastPercent = computed(() => {
  const order = props.byResource && nowMinute.value !== undefined ? props.days[0]!.toString().localeCompare(context.todayKey.value) : 1

  return order < 0 ? 100 : order > 0 ? 0 : Math.min(Math.max(percentOf(nowMinute.value!), 0), 100)
})

const isTodayShown = computed(() => props.days.some(day => day.toString() === context.todayKey.value))

/** Days wider than the screen open on today, or on the first one */
function scrollToToday() {
  const body = bodyEl.value
  const today = body?.querySelector<HTMLElement>('[data-slot=day][data-today]')
  const times = body?.querySelector<HTMLElement>('[data-slot=times]')

  if (body && times) {
    body.scrollLeft = today ? today.offsetLeft - times.offsetWidth : 0
  }
}

watch(() => props.days.join(), () => !horizontal && scrollToToday(), { flush: 'post' })

onMounted(() => {
  updateNow()
  nowTimer = setInterval(updateNow, 60_000)

  if (horizontal) {
    return
  }

  scrollToToday()

  // Scroll to the given hour, the first event of the range, or the first hour
  const firstEvent = allHours.value.reduce((min, span) => Math.min(min, span.start), Infinity)
  const hour = calendar.scrollToHour ?? (Number.isFinite(firstEvent) ? Math.floor(firstEvent / 60) : calendar.startHour)

  if (bodyEl.value) {
    bodyEl.value.scrollTop = Math.max(0, (hour * 60 - firstMinute.value) / 60 * (calendar.hourHeight ?? 48) - 8)
  }
})

onBeforeUnmount(() => clearInterval(nowTimer))
</script>

<template>
  <div
    ref="bodyEl"
    data-slot="body"
    :data-orientation="calendar.orientation"
    :class="theme.body({ class: [!horizontal && 'flex flex-col', ui?.body] })"
    :style="{ '--days': columns.length, '--hours': hours, '--hour-height': `${calendar.hourHeight}px` }"
  >
    <!-- Day headers and the all-day lane ~ each day's group carries its full name, so the headers are not read out -->
    <div
      v-if="!horizontal || showAllDay"
      data-slot="head"
      :class="theme.head({ class: ui?.head })"
    >
      <div
        :aria-hidden="$slots.corner ? undefined : true"
        data-slot="corner"
        :class="theme.corner({ class: [byResource && $slots['group-header'] && 'row-span-2', ui?.corner] })"
      >
        <slot name="corner" />
      </div>

      <template v-if="byResource && $slots['group-header']">
        <div
          v-for="({ group, resources }, index) in groups"
          :key="`group-${index}`"
          data-slot="group-header"
          :data-group-start="index > 0 ? '' : undefined"
          :class="theme.groupHeader({ class: ui?.groupHeader })"
          :style="{ gridColumn: `span ${resources.length}` }"
        >
          <slot
            name="group-header"
            :group
            :resources
          />
        </div>
      </template>

      <!-- (a heading of its own may hold a button) -->
      <div
        v-for="{ key, day, date, resource, startsGroup } in columns"
        :key="`header-${key}`"
        data-slot="day-header"
        :aria-hidden="$slots['column-header'] ? undefined : true"
        :data-today="!byResource && date === context.todayKey.value ? '' : undefined"
        :data-group-start="startsGroup ? '' : undefined"
        :data-blocked="movedSpan && isBlocked(movedSpan, key) ? '' : undefined"
        :class="theme.dayHeader({ class: ui?.dayHeader })"
      >
        <slot
          name="column-header"
          :day
          :date
          :resource
        >
          <span
            v-if="resource"
            class="truncate"
          >{{ resource.label }}</span>
          <template v-else>
            <span :class="theme.dayHeaderName({ class: ui?.dayHeaderName })">
              {{ formatDay(day, { weekday: 'short' }) }}
            </span>
            <span :class="theme.dayHeaderNumber({ class: ui?.dayHeaderNumber })">
              {{ day.day }}
            </span>
          </template>
        </slot>
      </div>

      <template v-if="showAllDay">
        <div
          aria-hidden="true"
          :class="theme.allDayLabel({ class: ui?.allDayLabel })"
        >
          {{ $t('eventCalendar.allDay') }}
        </div>

        <div
          :ref="el => bind('track:all-day', el, element => barSpansApi.api.bindTrack(element, ALL_DAY))"
          data-slot="all-day"
          role="group"
          :aria-label="$t('eventCalendar.allDay')"
          :data-editable="context.isCreatable.value ? '' : undefined"
          :class="theme.allDay({ class: ui?.allDay })"
          :style="{ height: `${barLaneCount * BAR_HEIGHT + 4}px` }"
          @pointerdown="context.pressTrack($event, ALL_DAY, barSpansApi)"
        >
          <div
            v-for="span in barSpansApi.shown.value"
            :key="span.id"
            v-bind="barSpansApi.api.spanAttrs(barSpansApi.state.value, span.id)"
            :style="barStyle(span)"
            :class="theme.barWrap({ class: ui?.barWrap })"
          >
            <!-- Where a dragged event lands -->
            <span
              v-if="span.item"
              data-slot="ghost"
              aria-hidden="true"
              :class="context.ghostClass(span.item, 'inset-x-0.5 inset-y-0')"
              :style="context.eventStyle(span.item)"
            />
            <EventCalendarEvent
              :span-id="span.id"
              :item="span.item"
              :label="barLabel(span)"
              :time-label="barTimeLabel(span)"
              :start="span.item?.start ?? days[span.start]!.toZonedDateTime(context.timeZone.value)"
              :end="span.item?.end ?? days[span.end - 1]!.add({ days: 1 }).toZonedDateTime(context.timeZone.value)"
              axis="x"
              compact
              :start-edge="span.startsHere && span.item?.allDay !== false"
              :end-edge="span.endsHere && span.item?.allDay !== false"
              :locked="!!span.item?.locked || !context.isEditable.value"
              :action="barSpansApi.api.action(barSpansApi.state.value, span.id)"
              :bind="el => bind(`bar:${span.id}`, el, element => barSpansApi.api.bindSpan(element, span.id))"
              @pointerdown="context.pressSpan($event, span, !!span.item?.locked || !context.isEditable.value, barSpansApi)"
              @click="context.click($event, span.item)"
              @keydown="handleKeydown($event, span, barSpansApi.api)"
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
            </EventCalendarEvent>
          </div>
        </div>
      </template>
    </div>

    <div
      ref="gridEl"
      data-slot="grid"
      :class="horizontal ? theme.dayRows({ class: ui?.dayRows }) : theme.grid({ class: ui?.grid })"
    >
      <div
        v-if="horizontal"
        ref="scaleEl"
        data-slot="times"
        aria-hidden="true"
        :class="theme.hourScale({ class: ui?.hourScale })"
      >
        <span
          v-for="minute in ticks"
          :key="minute"
          data-slot="time"
          :style="{ left: `${(minute - firstMinute) / (lastMinute - firstMinute) * 100}%` }"
          :class="theme.hourTick({ class: ui?.hourTick })"
        >{{ formatMinutes(minute, false) }}</span>
      </div>
      <div
        v-else
        ref="timesEl"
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

        <div
          v-if="byResource && showNow && isTodayShown"
          data-slot="now-label"
          :class="theme.nowLabel({ class: ui?.nowLabel })"
          :style="{ top: `${percentOf(nowMinute!)}%` }"
        >
          {{ formatMinutes(nowMinute!) }}
        </div>
      </div>

      <template
        v-for="({ key, day, date, resource, startsGroup }, index) in columns"
        :key
      >
        <div
          v-if="horizontal"
          data-slot="day-start"
          :data-today="date === context.todayKey.value ? '' : undefined"
          :class="theme.dayStart({ class: ui?.dayStart })"
        >
          <slot
            v-if="$slots['day-start']"
            name="day-start"
            v-bind="daySlots[index]!"
          />
          <template v-else>
            {{ formatDay(day, { weekday: 'short' }) }} {{ day.day }}
          </template>
        </div>

        <div
          :ref="el => bind(`track:${key}`, el, element => hourSpans.api.bindTrack(element, key))"
          data-slot="day"
          role="group"
          :aria-label="resource?.label ?? context.dayLabel(day)"
          :data-day="date"
          :data-resource="resource ? key : undefined"
          :data-today="!byResource && date === context.todayKey.value ? '' : undefined"
          :data-group-start="startsGroup ? '' : undefined"
          :data-blocked="movedSpan && isBlocked(movedSpan, key) ? '' : undefined"
          :data-editable="context.isCreatable.value ? '' : undefined"
          :class="horizontal ? theme.dayTrack({ class: ui?.dayTrack }) : theme.day({ class: ui?.day })"
          @pointerdown="context.pressTrack($event, key, hourSpans)"
        >
          <div
            v-if="pastPercent"
            data-slot="past"
            aria-hidden="true"
            :class="theme.past({ class: ui?.past })"
            :style="{ height: `${pastPercent}%` }"
          />

          <div
            v-for="closure in closuresByKey.get(key)"
            :key="closure.key"
            data-slot="closure"
            :class="theme.closure({ class: ui?.closure })"
            :style="closure.style"
          >
            <span
              v-if="closure.label"
              :class="theme.closureLabel({ class: ui?.closureLabel })"
            >{{ closure.label }}</span>
          </div>

          <div
            v-for="span in hoursByColumn.get(key) ?? []"
            :key="span.id"
            v-bind="hourSpans.api.spanAttrs(hourSpans.state.value, span.id)"
            :style="hourSpans.api.spanStyle(span, hourLanes.get(span.id))"
            :class="theme.eventWrap({ class: ui?.eventWrap })"
          >
            <!-- Where a dragged event lands -->
            <span
              v-if="span.item"
              data-slot="ghost"
              aria-hidden="true"
              :class="context.ghostClass(span.item, 'inset-px')"
              :style="context.eventStyle(span.item)"
            />
            <EventCalendarEvent
              :span-id="span.id"
              :item="span.item"
              :title="horizontal ? hourLabel(span) : undefined"
              :label="hourLabel(span)"
              :time-label="formatTimeRange((span.whole ?? span).start, (span.whole ?? span).end)"
              :start="toZoned(span.track, (span.whole ?? span).start)"
              :end="toZoned(span.track, (span.whole ?? span).end)"
              :axis
              :compact="horizontal || (span.end - span.start) / 60 * (calendar.hourHeight ?? 48) < 40"
              start-edge
              end-edge
              :locked="isLocked(span)"
              :action="hourSpans.api.action(hourSpans.state.value, span.id)"
              :bind="el => bind(`span:${span.id}`, el, element => hourSpans.api.bindSpan(element, span.id))"
              @pointerdown="context.pressSpan($event, span, isLocked(span), hourSpans)"
              @click="context.click($event, span.item)"
              @keydown="handleKeydown($event, span, hourSpans.api)"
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
            </EventCalendarEvent>
          </div>

          <div
            v-for="{ start, end, events, style } in foldsByColumn.get(key)"
            :key="`crowded-${start.hour}`"
            data-slot="crowded-hour"
            :class="theme.crowdedHour({ class: ui?.crowdedHour })"
            :style
          >
            <slot
              name="crowded-hour"
              :day
              :start
              :end
              :events
            />
          </div>

          <!-- Now -->
          <div
            v-if="showNow && date === context.todayKey.value"
            data-slot="now"
            :data-joined="byResource ? '' : undefined"
            aria-hidden="true"
            :class="horizontal ? theme.nowX({ class: ui?.nowX }) : theme.now({ class: ui?.now })"
            :style="{ [horizontal ? 'left' : 'top']: `${percentOf(nowMinute!)}%` }"
          />
        </div>

        <div
          v-if="horizontal"
          data-slot="day-end"
          :class="theme.dayEnd({ class: ui?.dayEnd })"
        >
          <slot
            v-if="$slots['day-end']"
            name="day-end"
            v-bind="daySlots[index]!"
          />
        </div>
      </template>
    </div>
  </div>
</template>
