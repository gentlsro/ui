<script setup lang="ts">
import { stackSpans } from '@ui-sdk/core'
import type { SpanAction } from '@ui-sdk/core'

// Types
import type { IEventCalendarEvent } from './types/event-calendar-event.type'

// Functions
import type { EventCalendarBarSpan } from './functions/event-calendar-bars'
import type { EventCalendarItem } from './functions/useEventCalendarContext'
import { barSpanId, barSpans, createBarCommit } from './functions/event-calendar-bars'
import { useEventCalendarContext, useSpanBindings } from './functions/useEventCalendarContext'
import { useEventCalendarSpans } from './functions/useEventCalendarSpans'

// Theme
import { eventCalendarTheme } from './event-calendar.theme'

const props = defineProps<{
  /** The weeks shown, each the days of one row (excluded weekdays left out) */
  weeks: Temporal.PlainDate[][]

  /** The month shown; days of other months are `data-outside` */
  month: Temporal.PlainYearMonth
}>()

defineSlots<{
  'month-day'?: (props: { day: Temporal.PlainDate, date: string, outside: boolean }) => any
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
const { props: calendar, formatDay, formatMinutes, describe } = context
const theme = eventCalendarTheme()
const ui = computed(() => context.ui.value)
const rootEl = useTemplateRef<HTMLElement>('rootEl')
const { bind } = useSpanBindings()

const BAR_HEIGHT = 22
const WEEKDAYS_HEIGHT = 30
/** A week's height besides its events: the day numbers and the room under the last one */
const WEEK_CHROME = 36
const minLimit = computed(() => Math.max(1, typeof calendar.monthEventLimit === 'number' ? calendar.monthEventLimit : 3))
const { height: rootHeight } = useElementSize(rootEl)

const limit = computed(() => {
  if (calendar.monthEventLimit !== 'auto') {
    return minLimit.value
  }

  // As many as fit in the stretched weeks, above their "+N more"
  const weekHeight = (rootHeight.value - WEEKDAYS_HEIGHT) / props.weeks.length

  return Math.max(minLimit.value, Math.floor((weekHeight - WEEK_CHROME) / BAR_HEIGHT) - 1)
})
const weekKeys = computed(() => props.weeks.map((_, index) => `week-${index}`))
const columns = computed(() => props.weeks[0]?.length ?? 7)

function columnsOf(track: string) {
  return props.weeks[weekKeys.value.indexOf(track)] ?? []
}

// Spans ~ each week is a track; a span's start and end are column indexes, an event over several weeks has a segment
// in each
const source = computed(() => {
  const first = props.weeks[0]?.[0]
  const last = props.weeks.at(-1)?.at(-1)

  if (!first || !last) {
    return []
  }

  const items = context.itemsBetween(first, last)

  return props.weeks.flatMap((week, index) => barSpans(items, week, weekKeys.value[index]!))
})

const spans = useEventCalendarSpans<EventCalendarBarSpan>(() => source.value, {
  axis: 'x',
  min: () => 0,
  max: () => columns.value,
  step: () => 1,
  minSize: () => 1,
  tracks: () => weekKeys.value,
  size: () => (context.isCreatable.value ? 1 : undefined),
  create: span => (context.isCreatable.value ? { ...span, id: generateUUID(), startsHere: true, endsHere: true } : null),
  disabled: span => !!span.item?.locked || !context.isEditable.value,
  label: spanLabel,
  message: context.spansMessage,
  set: (value, details) => {
    const previous = spans.state.value.spans.find(span => span.id === details.id)
    const next = value.find(span => span.id === details.id)
    const accepted = commit(value, details)

    // A segment that moves to another week comes back with that week's id: keep the keyboard on it
    if (accepted && details.reason === 'move-key' && previous?.item && next && next.track !== previous.track) {
      const id = barSpanId(previous.item.id, next.track)

      nextTick(() => {
        rootEl.value?.querySelector<HTMLElement>(`[data-span-id="${id}"] [data-slot="event"]`)?.focus()
      })
    }

    return accepted
  },
})

const commit = createBarCommit({ context, columnsOf, before: () => spans.state.value.spans })

function spanLabel(span: EventCalendarBarSpan) {
  const week = columnsOf(span.track)
  const item = span.item
  const firstDay = span.startsHere || !item ? week[span.start]! : item.firstDay
  const lastDay = span.endsHere || !item ? week[span.end - 1] ?? firstDay : item.lastDay
  const timed = item && !item.allDay

  return describe({
    title: item?.event.title,
    firstDay,
    lastDay,
    startMinute: timed ? item.start.hour * 60 + item.start.minute : undefined,
    endMinute: timed ? item.end.hour * 60 + item.end.minute : undefined,
  })
}

function timeLabel(span: EventCalendarBarSpan) {
  if (!span.item || span.item.allDay || !span.startsHere) {
    return ''
  }

  return formatMinutes(span.item.start.hour * 60 + span.item.start.minute)
}

const lanes = computed(() => stackSpans(spans.shown.value))

const byWeek = computed(() => {
  const result = new Map<string, EventCalendarBarSpan[]>()

  for (const span of spans.shown.value) {
    result.set(span.track, [...(result.get(span.track) ?? []), span])
  }

  return result
})

/** A span shows when its lane fits under the limit, or while it is dragged */
function isShown(span: EventCalendarBarSpan) {
  return (lanes.value.get(span.id)?.lane ?? 0) < limit.value || !!spans.api.action(spans.state.value, span.id)
}

/** How many bars each column of a week hides */
function hiddenCounts(track: string) {
  const counts = Array.from<number>({ length: columns.value }).fill(0)

  for (const span of byWeek.value.get(track) ?? []) {
    if (isShown(span)) {
      continue
    }

    for (let column = span.start; column < span.end; column++) {
      counts[column]! += 1
    }
  }

  return counts
}

function barStyle(span: EventCalendarBarSpan) {
  const lane = lanes.value.get(span.id)?.lane ?? 0

  return `${spans.api.spanStyle(span)};top:${Math.min(lane, limit.value) * BAR_HEIGHT}px;height:${BAR_HEIGHT - 2}px`
}

function weekLabel(week: Temporal.PlainDate[]) {
  return `${context.dayLabel(week[0]!)} – ${context.dayLabel(week.at(-1)!)}`
}

// Interaction
watch(() => spans.state.value.draft, draft => context.dragging(draft, { axis: 'x', root: rootEl.value }))

function handleKeydown(event: KeyboardEvent, span: { id: string, item?: EventCalendarItem }) {
  if (context.keydown(event, span.item) && spans.api.keydown(event, span.id)) {
    event.preventDefault()
  }
}

useEventListener(globalThis.window, 'blur', () => spans.api.cancel())
</script>

<template>
  <div
    ref="rootEl"
    data-slot="body"
    :class="theme.body({ class: ui?.body })"
    :style="{ '--days': columns }"
  >
    <div
      data-slot="month"
      :class="theme.month({ class: ui?.month })"
    >
      <!-- Weekday names ~ each day button carries its full date -->
      <div
        aria-hidden="true"
        :class="theme.monthWeekdays({ class: ui?.monthWeekdays })"
      >
        <div
          v-for="day in weeks[0]"
          :key="day.dayOfWeek"
          :class="theme.monthWeekday({ class: ui?.monthWeekday })"
        >
          {{ formatDay(day, { weekday: 'short' }) }}
        </div>
      </div>

      <div
        v-for="(week, weekIndex) in weeks"
        :key="weekKeys[weekIndex]"
        data-slot="month-week"
        role="group"
        :aria-label="weekLabel(week)"
        :class="theme.monthWeek({ class: ui?.monthWeek })"
        :style="$slots['month-day'] ? undefined : { minHeight: `${(minLimit + 1) * BAR_HEIGHT + WEEK_CHROME}px` }"
      >
        <!-- Days -->
        <div
          v-for="day in week"
          :key="day.toString()"
          data-slot="month-day"
          :data-day="day.toString()"
          :data-today="day.toString() === context.todayKey.value ? '' : undefined"
          :data-outside="day.year !== month.year || day.month !== month.month ? '' : undefined"
          :class="theme.monthDay({ class: ui?.monthDay })"
        >
          <slot
            v-if="$slots['month-day']"
            name="month-day"
            :day
            :date="day.toString()"
            :outside="day.year !== month.year || day.month !== month.month"
          />
          <span
            v-else-if="!context.canOpenDay.value"
            data-slot="month-day-number"
            :data-today="day.toString() === context.todayKey.value ? '' : undefined"
            :class="theme.monthDayNumber({ class: ui?.monthDayNumber })"
          >
            {{ day.day }}
          </span>
          <button
            v-else
            type="button"
            data-slot="month-day-number"
            :aria-label="context.dayLabel(day)"
            :data-today="day.toString() === context.todayKey.value ? '' : undefined"
            :class="theme.monthDayNumber({ class: ui?.monthDayNumber })"
            @click="context.openDay(day)"
          >
            {{ day.day }}
          </button>
        </div>

        <!-- Bars -->
        <div
          v-if="!$slots['month-day']"
          :ref="el => bind(`track:${weekKeys[weekIndex]}`, el, element => spans.api.bindTrack(element, weekKeys[weekIndex]!))"
          data-slot="month-track"
          :data-editable="context.isCreatable.value ? '' : undefined"
          :class="theme.monthTrack({ class: ui?.monthTrack })"
          @pointerdown="context.pressTrack($event, weekKeys[weekIndex]!, spans)"
        >
          <template
            v-for="span in byWeek.get(weekKeys[weekIndex]!) ?? []"
            :key="span.id"
          >
            <div
              v-if="isShown(span)"
              v-bind="spans.api.spanAttrs(spans.state.value, span.id)"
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
                :label="spanLabel(span)"
                :time-label="timeLabel(span)"
                :start="span.item?.start ?? week[span.start]!.toZonedDateTime(context.timeZone.value)"
                :end="span.item?.end ?? (week[span.end - 1] ?? week[span.start]!).add({ days: 1 }).toZonedDateTime(context.timeZone.value)"
                axis="x"
                compact
                :start-edge="span.startsHere && span.item?.allDay !== false"
                :end-edge="span.endsHere && span.item?.allDay !== false"
                :locked="!!span.item?.locked || !context.isEditable.value"
                :action="spans.api.action(spans.state.value, span.id)"
                :bind="el => bind(`span:${span.id}`, el, element => spans.api.bindSpan(element, span.id))"
                @pointerdown="context.pressSpan($event, span, !!span.item?.locked || !context.isEditable.value, spans)"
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
          </template>

          <!-- +N more ~ opens the day -->
          <template
            v-for="(count, column) in hiddenCounts(weekKeys[weekIndex]!)"
            :key="`more-${column}`"
          >
            <span
              v-if="count && !context.canOpenDay.value"
              data-slot="month-more"
              :data-day="week[column]!.toString()"
              :class="theme.monthMore({ class: ui?.monthMore })"
              :style="{ left: `${(column / columns) * 100}%`, width: `${100 / columns}%` }"
            >
              {{ $t('eventCalendar.more', { count }) }}
            </span>
            <button
              v-else-if="count"
              type="button"
              data-slot="month-more"
              :data-day="week[column]!.toString()"
              :class="theme.monthMore({ class: ui?.monthMore })"
              :style="{ left: `${(column / columns) * 100}%`, width: `${100 / columns}%` }"
              @pointerdown.stop
              @click="context.openDay(week[column]!)"
            >
              {{ $t('eventCalendar.more', { count }) }}
            </button>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>
