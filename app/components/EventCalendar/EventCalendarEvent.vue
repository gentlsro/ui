<script setup lang="ts">
import type { SpanAction } from '@ui-sdk/core'

// Types
import type { IEventCalendarEvent } from './types/event-calendar-event.type'

// Functions
import type { EventCalendarItem } from './functions/useEventCalendarContext'
import { useEventCalendarContext } from './functions/useEventCalendarContext'

// Theme
import { eventCalendarTheme } from './event-calendar.theme'

defineProps<{
  /** The event; undefined while a new one is drawn */
  item?: EventCalendarItem

  /** Its span, whose drag it follows */
  spanId?: string

  /** What screen readers call it, at the place it shows now */
  label: string

  /** The times or days it shows now */
  timeLabel: string
  start: Temporal.ZonedDateTime
  end: Temporal.ZonedDateTime

  /** The direction its track runs: `y` (the hours), `x` (bars, the timeline) */
  axis: 'x' | 'y'

  /** Its edges that can be pulled */
  startEdge?: boolean
  endEdge?: boolean

  /** Title and time on one line */
  compact?: boolean
  locked?: boolean
  action?: SpanAction

  /** Joins the focusable element to the spans */
  bind: (el: unknown) => void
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
const theme = eventCalendarTheme()
const ui = computed(() => context.ui.value)
</script>

<template>
  <div
    :ref="el => bind(el)"
    data-slot="event"
    role="button"
    tabindex="0"
    :aria-label="label"
    :aria-describedby="locked ? undefined : `${context.uid}-hint-${axis}`"
    :data-event-id="item?.id"
    :data-variant="item?.event.variant ?? 'soft'"
    :data-all-day="item?.allDay ? '' : undefined"
    :data-compact="compact ? '' : undefined"
    :data-disabled="locked ? '' : undefined"
    :data-held="spanId && context.heldId.value === spanId ? '' : undefined"
    :class="context.eventClass(item)"
    :style="[context.eventStyle(item), context.dragStyleOf(spanId)]"
  >
    <span
      data-slot="event-content"
      :class="theme.eventContent({ class: ui?.eventContent })"
    >
      <slot
        name="event"
        :event="item?.event"
        :start
        :end
        :time-label="timeLabel"
        :compact
        :action
      >
        <span
          data-slot="event-title"
          :class="theme.eventTitle({ class: ui?.eventTitle })"
        >
          {{ item?.event.title ?? $t('eventCalendar.newEvent') }}
        </span>
        <span
          v-if="timeLabel"
          data-slot="event-time"
          :class="theme.eventTime({ class: ui?.eventTime })"
        >
          {{ timeLabel }}
        </span>
      </slot>
    </span>

    <!-- Resize handles -->
    <template v-if="!locked">
      <span
        v-if="startEdge"
        data-span-edge="start"
        data-slot="edge"
        aria-hidden="true"
        :class="axis === 'y'
          ? theme.edge({ class: ['top-0', ui?.edge] })
          : theme.edgeX({ class: ['left-0', ui?.edgeX] })"
      />
      <span
        v-if="endEdge"
        data-span-edge="end"
        data-slot="edge"
        aria-hidden="true"
        :class="axis === 'y'
          ? theme.edge({ class: ['bottom-0', ui?.edge] })
          : theme.edgeX({ class: ['right-0', ui?.edgeX] })"
      />
    </template>
  </div>
</template>
