import type { Span, SpanAction, SpansReason } from '@ui-sdk/core'

// Functions
import type { EventCalendarContext, EventCalendarItem } from './useEventCalendarContext'

/**
 * An event drawn as a bar over day columns (the all-day lane, a month week): `start` and `end` are column indexes,
 * `end` exclusive. An event that runs past the row (a month week, the shown range) gets one segment per row, so the
 * span id is `<event id>@<track>`
 */
export type EventCalendarBarSpan = Span & {
  item?: EventCalendarItem

  /** The segment holds the event's first / last day, so that edge can be pulled */
  startsHere: boolean
  endsHere: boolean
}

export function barSpanId(itemId: string, track: string) {
  return `${itemId}@${track}`
}

/** The bar segments of `items` on one row of day columns */
export function barSpans(items: EventCalendarItem[], columns: Temporal.PlainDate[], track: string) {
  return items.flatMap<EventCalendarBarSpan>(item => {
    const start = columns.findIndex(day => Temporal.PlainDate.compare(day, item.firstDay) >= 0)
    const end = columns.findLastIndex(day => Temporal.PlainDate.compare(day, item.lastDay) <= 0)

    if (start === -1 || end === -1 || end < start) {
      return []
    }

    return [{
      id: barSpanId(item.id, track),
      track,
      start,
      end: end + 1,
      item,
      startsHere: columns[start]!.equals(item.firstDay),
      endsHere: columns[end]!.equals(item.lastDay),
    }]
  })
}

type BarCommitOptions = {
  context: EventCalendarContext

  /** The day columns of a track */
  columnsOf: (track: string) => Temporal.PlainDate[]

  /** The segments as they were before the change */
  before: () => EventCalendarBarSpan[]

  /** Extra fields for an event drawn on a track, like the timeline's resource */
  drawn?: (track: string) => { resourceId?: string | number }
}

/**
 * Turns a committed bar segment into an event change: a move shifts the whole event by the days its segment moved
 * (to another week too), a pulled edge sets that day, a drawn segment creates an all-day event
 */
export function createBarCommit(options: BarCommitOptions) {
  const { context, columnsOf, before } = options

  return (value: EventCalendarBarSpan[], details: { id: string, action: SpanAction, reason: SpansReason }) => {
    const previous = before().find(span => span.id === details.id)
    const span = value.find(item => item.id === details.id)
    const change = { action: details.action, reason: details.reason }

    if (details.action === 'delete') {
      return previous?.item ? context.remove(previous.item, details.reason) : false
    }

    if (!span) {
      return false
    }

    const columns = columnsOf(span.track)
    const firstDay = columns[span.start]
    const lastDay = columns[span.end - 1]

    if (!firstDay || !lastDay) {
      return false
    }

    if (details.action === 'draw') {
      const created = context.create({
        id: span.id,
        allDay: true,
        start: firstDay.toZonedDateTime(context.timeZone.value),
        end: lastDay.add({ days: 1 }).toZonedDateTime(context.timeZone.value),
        ...options.drawn?.(span.track),
      }, details.reason)

      return !!created
    }

    const item = previous?.item

    if (!item || !previous) {
      return false
    }

    if (details.action === 'move') {
      const from = columnsOf(previous.track)[previous.start]

      if (!from) {
        return false
      }

      const shift = firstDay.since(from).days

      return context.setDays(item, {
        firstDay: item.firstDay.add({ days: shift }),
        lastDay: item.lastDay.add({ days: shift }),
      }, change)
    }

    // A timed event keeps its length: in the bars it moves by days, its times change in the hours
    if (!item.allDay) {
      return false
    }

    return context.setDays(item, {
      firstDay: span.start === previous.start ? item.firstDay : firstDay,
      lastDay: span.end === previous.end ? item.lastDay : lastDay,
    }, change)
  }
}
