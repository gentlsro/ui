<script setup lang="ts">
import { stackSpans } from '@ui-sdk/core'
import type { Span, SpanAction, SpansReason } from '@ui-sdk/core'

// Types
import type { IEventCalendarEvent } from './types/event-calendar-event.type'

// Functions
import type { EventCalendarItem } from './functions/useEventCalendarContext'
import { useEventCalendarContext, useSpanBindings } from './functions/useEventCalendarContext'
import { useEventCalendarSpans } from './functions/useEventCalendarSpans'

// Theme
import { eventCalendarTheme } from './event-calendar.theme'

type TimelineSpan = Span & {
  item?: EventCalendarItem

  /** All-day, or runs past the shown range: only part of it shows, so it stays locked */
  clipped?: boolean
}

const props = defineProps<{
  /** The days shown, side by side */
  days: Temporal.PlainDate[]
}>()

defineSlots<{
  event?: (props: {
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
const { props: calendar, formatDay, formatMinutes, describe } = context
const theme = eventCalendarTheme()
const ui = computed(() => context.ui.value)
const bodyEl = useTemplateRef<HTMLElement>('bodyEl')
const { bind } = useSpanBindings()

const resources = computed(() => calendar.resources ?? [])
const trackKeys = computed(() => resources.value.map(resource => String(resource.id)))

// Range ~ one day shows `startHour` to `endHour`, several days every hour; a span's start and end are wall-clock
// minutes from the range's first shown hour
const isSingleDay = computed(() => props.days.length === 1)
const firstHour = computed(() => (isSingleDay.value ? Math.min(Math.max(Math.floor(calendar.startHour), 0), 23) : 0))

const totalMinutes = computed(() => {
  if (!isSingleDay.value) {
    return props.days.length * 1440
  }

  return Math.max(Math.min(Math.ceil(calendar.endHour), 24) * 60, firstHour.value * 60 + 60) - firstHour.value * 60
})

const origin = computed(() => props.days[0]!.toPlainDateTime({ hour: firstHour.value }))
const hours = computed(() => totalMinutes.value / 60)

function minutesFromOrigin(date: Temporal.ZonedDateTime) {
  return date.toPlainDateTime().since(origin.value).total({ unit: 'minute' })
}

function toZoned(minutes: number) {
  return origin.value.add({ minutes }).toZonedDateTime(context.timeZone.value)
}

/** An hour column of the header: its label and whether a day starts there */
const hourColumns = computed(() => Array.from({ length: hours.value }, (_, index) => {
  const at = origin.value.add({ hours: index })

  return {
    key: index,
    dayStart: !isSingleDay.value && at.hour === 0,
    day: at.toPlainDate(),
    label: formatMinutes(at.hour * 60, false),
  }
}))

const source = computed<TimelineSpan[]>(() => {
  const tracks = new Set(trackKeys.value)

  return context.itemsBetween(props.days[0]!, props.days.at(-1)!).flatMap(item => {
    const track = isNil(item.event.resourceId) ? undefined : String(item.event.resourceId)

    if (!track || !tracks.has(track)) {
      return []
    }

    const startMinute = minutesFromOrigin(item.start)
    const endMinute = minutesFromOrigin(item.end)
    const from = Math.max(startMinute, 0)
    const to = Math.min(endMinute, totalMinutes.value)

    if (to <= from) {
      return []
    }

    return [{
      id: item.id,
      track,
      start: from,
      end: to,
      item,
      clipped: item.allDay || from !== startMinute || to !== endMinute,
    }]
  })
})

function isLocked(span: TimelineSpan) {
  return !!span.item?.locked || !!span.clipped || !context.isEditable.value
}

function spanLabel(span: TimelineSpan) {
  const start = toZoned(span.start)
  const end = toZoned(span.end)
  const endsAtMidnight = end.hour === 0 && end.minute === 0 && span.end > span.start
  const lastDay = endsAtMidnight ? end.toPlainDate().subtract({ days: 1 }) : end.toPlainDate()

  return describe({
    title: span.item?.event.title,
    firstDay: start.toPlainDate(),
    lastDay,
    startMinute: start.hour * 60 + start.minute,
    endMinute: endsAtMidnight ? 1440 : end.hour * 60 + end.minute,
    resource: context.resourcesById.value.get(span.track),
  })
}

function timeLabel(span: TimelineSpan) {
  const start = toZoned(span.start)
  const end = toZoned(span.end)

  return `${formatMinutes(start.hour * 60 + start.minute)}–${formatMinutes(end.hour * 60 + end.minute)}`
}

const spans = useEventCalendarSpans<TimelineSpan>(() => source.value, {
  axis: 'x',
  min: () => 0,
  max: () => totalMinutes.value,
  step: () => Math.max(1, calendar.step),
  minSize: () => Math.max(1, calendar.minDuration ?? calendar.step),
  maxSize: () => calendar.maxDuration ?? Infinity,
  overlap: calendar.overlap,
  tracks: () => trackKeys.value,
  size: () => (context.isCreatable.value && (calendar.defaultDuration ?? 0) > 0 ? calendar.defaultDuration : undefined),
  create: span => (context.isCreatable.value ? { ...span, id: generateUUID() } : null),
  disabled: isLocked,
  label: spanLabel,
  message: context.spansMessage,
  set: (value, details) => commit(value, details),
})

function commit(value: TimelineSpan[], details: { id: string, action: SpanAction, reason: SpansReason }): boolean {
  const previous = spans.state.value.spans.find(span => span.id === details.id)
  const span = value.find(item => item.id === details.id)

  if (details.action === 'delete') {
    return previous?.item ? context.remove(previous.item, details.reason) : false
  }

  if (!span) {
    return false
  }

  const resourceId = context.resourcesById.value.get(span.track)?.id
  const range = { start: toZoned(span.start), end: toZoned(span.end), resourceId }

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

const lanes = computed(() => stackSpans(spans.shown.value))

const byTrack = computed(() => {
  const result = new Map<string, TimelineSpan[]>()

  for (const span of spans.shown.value) {
    result.set(span.track, [...(result.get(span.track) ?? []), span])
  }

  return result
})

// Interaction
watch(() => spans.state.value.draft, draft => context.dragging(draft, { axis: 'x', root: bodyEl.value }))

function handleKeydown(event: KeyboardEvent, span: TimelineSpan) {
  if (context.keydown(event, span.item) && spans.api.keydown(event, span.id)) {
    event.preventDefault()
  }
}

useEventListener(globalThis.window, 'blur', () => spans.api.cancel())

// Now
const nowMinute = ref<number>()
let nowTimer: ReturnType<typeof setInterval> | undefined

function updateNow() {
  nowMinute.value = minutesFromOrigin(now(context.timeZone.value))
}

const showNow = computed(() => {
  return !calendar.noNowIndicator
    && nowMinute.value !== undefined
    && nowMinute.value >= 0
    && nowMinute.value < totalMinutes.value
})

onMounted(() => {
  updateNow()
  nowTimer = setInterval(updateNow, 60_000)

  // Scroll to the given hour or the first event
  const firstEvent = source.value.reduce((min, span) => Math.min(min, span.start), Infinity)
  const minute = isNil(calendar.scrollToHour)
    ? (Number.isFinite(firstEvent) ? firstEvent : 0)
    : calendar.scrollToHour * 60 - firstHour.value * 60

  if (bodyEl.value) {
    bodyEl.value.scrollLeft = Math.max(0, minute / 60 * (calendar.hourWidth ?? 64) - 16)
  }
})

onBeforeUnmount(() => clearInterval(nowTimer))
</script>

<template>
  <div
    ref="bodyEl"
    data-slot="body"
    :class="theme.body({ class: ui?.body })"
    :style="{ '--hours': hours, '--hour-width': `${calendar.hourWidth}px` }"
  >
    <div
      v-if="!resources.length"
      data-slot="empty"
      :class="theme.empty({ class: ui?.empty })"
    >
      {{ $t('eventCalendar.noResources') }}
    </div>

    <div
      v-else
      data-slot="timeline"
      :class="theme.timeline({ class: ui?.timeline })"
    >
      <div
        aria-hidden="true"
        :class="theme.timelineCorner({ class: ui?.timelineCorner })"
      />

      <!-- Hours ~ each row and event carries its own name and times, so the header is not read out -->
      <div
        aria-hidden="true"
        data-slot="timeline-header"
        :class="theme.timelineHeader({ class: ui?.timelineHeader })"
      >
        <div
          v-for="column in hourColumns"
          :key="column.key"
          data-slot="timeline-hour"
          :data-day-start="column.dayStart ? '' : undefined"
          :class="theme.timelineHour({ class: ui?.timelineHour })"
        >
          <template v-if="column.dayStart || (!isSingleDay && column.key === 0)">
            <!-- (two parts: the server's and the browser's ICU order the combined format differently) -->
            {{ formatDay(column.day, { weekday: 'short' }) }} {{ column.day.day }}
          </template>
          <template v-else>
            {{ column.label }}
          </template>
        </div>
      </div>

      <template
        v-for="(resource, index) in resources"
        :key="trackKeys[index]"
      >
        <div
          data-slot="timeline-resource"
          aria-hidden="true"
          :class="theme.timelineResource({ class: ui?.timelineResource })"
        >
          {{ resource.label }}
        </div>

        <div
          :ref="el => bind(`track:${trackKeys[index]}`, el, element => spans.api.bindTrack(element, trackKeys[index]!))"
          data-slot="timeline-track"
          role="group"
          :aria-label="resource.label"
          :data-resource="trackKeys[index]"
          :data-editable="context.isCreatable.value ? '' : undefined"
          :class="theme.timelineTrack({ class: ui?.timelineTrack })"
          @pointerdown="context.isCreatable.value && spans.api.trackPointerdown($event, trackKeys[index]!)"
        >
          <div
            v-for="span in byTrack.get(trackKeys[index]!) ?? []"
            :key="span.id"
            v-bind="spans.api.spanAttrs(spans.state.value, span.id)"
            :style="spans.api.spanStyle(span, lanes.get(span.id))"
            :class="theme.timelineWrap({ class: ui?.timelineWrap })"
          >
            <!-- Where a dragged event lands -->
            <span
              v-if="span.item"
              data-slot="ghost"
              aria-hidden="true"
              :class="context.ghostClass(span.item, 'inset-x-0 inset-y-1')"
              :style="context.eventStyle(span.item)"
            />
            <EventCalendarEvent
              :span-id="span.id"
              :item="span.item"
              :label="spanLabel(span)"
              :time-label="timeLabel(span)"
              :start="toZoned(span.start)"
              :end="toZoned(span.end)"
              axis="x"
              :compact="(lanes.get(span.id)?.lanes ?? 1) > 1"
              start-edge
              end-edge
              :locked="isLocked(span)"
              :action="spans.api.action(spans.state.value, span.id)"
              :bind="el => bind(`span:${span.id}`, el, element => spans.api.bindSpan(element, span.id))"
              @pointerdown="context.pointerdown($event); spans.api.spanPointerdown($event, span.id)"
              @click="context.click($event, span.item)"
              @keydown="handleKeydown($event, span)"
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
            v-if="showNow"
            data-slot="now"
            aria-hidden="true"
            :class="theme.nowX({ class: ui?.nowX })"
            :style="{ left: `${(nowMinute! / totalMinutes) * 100}%` }"
          />
        </div>
      </template>
    </div>
  </div>
</template>
