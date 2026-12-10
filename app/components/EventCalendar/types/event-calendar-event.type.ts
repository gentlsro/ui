// Types
import type { ControlColor } from '../../../theme/control'

/**
 * How an event is drawn: `soft` (a tint with a coloured edge), `solid` (filled), `outline` (a frame) or `striped`
 * (hatched, for time away)
 */
export type EventCalendarVariant = 'soft' | 'solid' | 'outline' | 'striped'

/** An event on the EventCalendar */
export type IEventCalendarEvent = {
  /** Unique id */
  id: string | number

  /** What screen readers and the event itself call it */
  title: string

  /**
   * When it starts. Any `Datetime`: a `Temporal.ZonedDateTime` or `PlainDateTime`, an ISO string, a `Date` or a
   * timestamp, read in the calendar's zone. Events the calendar changes come back as `Temporal.ZonedDateTime`
   */
  start: Datetime

  /** When it ends (exclusive), read like `start` */
  end: Datetime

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
}
