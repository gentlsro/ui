// Types
import type { ControlColor } from '../../../theme/control'

/**
 * Event styles include `soft` (a borderless tint), `solid` (filled), `outline` (a frame) or `striped`
 * (hatched, for time away)
 */
export type EventCalendarVariant = 'soft' | 'solid' | 'outline' | 'striped'

/**
 * What the calendar shows:
 * - `day`: one day's hours
 * - `week`: the week's hours, from `weekStartsOn`
 * - `days`: `days` days' hours, from `date`
 * - `month`: the month's weeks, events as bars on their days
 * - `timeline`: the `resources` as rows and time across them, for `timelineDays` days
 * - `resources`: one day's hours, a column for each of the `resources`
 */
export type EventCalendarView = 'day' | 'week' | 'days' | 'month' | 'timeline' | 'resources'

/** Time a resource can't be used, hatched under its events in the resources view */
export type IEventCalendarClosure = {
  start: Datetime
  end: Datetime

  /** Why, written over it */
  label?: string
}

/** A row of the timeline view, or a column of the resources view: a person, a room, a machine… */
export type IEventCalendarResource = {
  id: string | number

  /** What the row is called */
  label: string

  /** The colour of its events that set none, like an event's `color` */
  color?: ControlColor

  /** Neighbours that share it stand together in the resources view, with a stronger line before the next group */
  group?: string

  /** When it can't be used, in the resources view */
  closures?: IEventCalendarClosure[]

  /** Anything else the app keeps on the resource */
  [key: string]: any
}

/** An event on the EventCalendar */
export type IEventCalendarEvent = {
  /** Unique id */
  id: string | number

  /** What screen readers and the event itself call it */
  title: string

  /**
   * When it starts. Any `Datetime`: a `Temporal.ZonedDateTime` or `PlainDateTime`, an ISO string, a `Date` or a
   * timestamp, read in the calendar's zone. Events the calendar changes come back as `Temporal.ZonedDateTime`, all-day
   * events as `Temporal.PlainDate`
   */
  start: Datetime

  /** When it ends (exclusive; for an all-day event, the day after its last day), read like `start` */
  end: Datetime

  /** Takes whole days, without times: shown in the all-day lane and as bars in the month */
  allDay?: boolean

  /** The resource it belongs to: its row in the timeline, its column in the resources view */
  resourceId?: string | number

  /**
   * Colour: a preset (`primary`, `secondary`, `positive`, `warning`, `negative`, `info`, `neutral`, …) or any CSS
   * colour (`var(--brand)`, `#e11d48`)
   */
  color?: ControlColor

  /** How it is drawn, `soft` unless set */
  variant?: EventCalendarVariant

  /** A locked event can't be moved, resized or deleted, but can still be focused and clicked */
  disabled?: boolean

  /** Anything else the app keeps on the event comes back unchanged */
  [key: string]: any
}

/** A horizontal row's calendar day in the display zone, including events outside the visible hours */
export type IEventCalendarDay = {
  day: Temporal.PlainDate
  events: IEventCalendarEvent[]

  /** Timed minutes within this day, excluding all-day events */
  bookedMinutes: number
}

/** What changed an event */
export type EventCalendarAction = 'draw' | 'move' | 'resize' | 'delete'

/** Why it changed: a pointer drag, an arrow key, Delete / Backspace */
export type EventCalendarReason = 'drag' | 'move-key' | 'remove-press' | 'imperative'

/** The payload of the `change` emit */
export type IEventCalendarChange = {
  action: EventCalendarAction
  reason: EventCalendarReason

  /** The event as it is now (for `delete`, as it was) */
  event: IEventCalendarEvent

  /** The event before the change (undefined for `draw`) */
  previous?: IEventCalendarEvent
}

/** The range a drag or click on empty time drew, handed to `createEvent` */
export type IEventCalendarRange = {
  /** The id the drawn span has; give it to the new event to keep the keyboard focus on it */
  id: string

  start: Temporal.ZonedDateTime
  end: Temporal.ZonedDateTime

  /** Drawn in the all-day lane or the month: whole days. `start` and `end` are then midnights, `end` exclusive */
  allDay: boolean

  /** The resource it was drawn on, in the timeline and the resources view */
  resourceId?: string | number
}
