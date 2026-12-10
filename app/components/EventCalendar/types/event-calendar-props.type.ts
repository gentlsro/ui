// Types
import type { IEventCalendarEvent, IEventCalendarRange } from './event-calendar-event.type'
import type { IEventCalendarUi } from '../event-calendar.theme'

// Models
import type { DayEnum } from '#layers/utilities/app/enums/day.enum'

export type IEventCalendarProps = {
  /**
   * Builds the event a drag (or a click, see `defaultDuration`) on empty time draws. Return `null` to draw nothing.
   * Without it, a drawn event is `{ id: <uuid>, title: 'New event' }`. Only with `creatable`
   */
  createEvent?: (range: IEventCalendarRange) => IEventCalendarEvent | null | undefined

  /**
   * Whether dragging across empty time draws a new event
   */
  creatable?: boolean

  /**
   * Any day of the range to show (`v-model:date`); the range starts on the `weekStartsOn` day on or before it.
   * Defaults to today
   */
  date?: Datetime

  /**
   * How many days to show, from the start of the range
   */
  days?: number

  /**
   * How long an event a click on empty time draws, in minutes. `0` draws only by dragging
   */
  defaultDuration?: number

  /**
   * Whether Delete and Backspace remove the focused event
   */
  deletable?: boolean

  /**
   * The last hour shown (exclusive), 1 to 24
   */
  endHour?: number

  /**
   * Weekdays left out of the range (e.g. weekends)
   */
  excludedDays?: DayEnum[]

  /**
   * How times are written. Defaults to the locale's
   */
  hourFormat?: '12h' | '24h'

  /**
   * The height of one hour, in px
   */
  hourHeight?: number

  /**
   * The name screen readers hear for the calendar. Defaults to the shown range
   */
  label?: string

  /**
   * The longest an event can be, in minutes
   */
  maxDuration?: number

  /**
   * The shortest an event can be, in minutes. Defaults to `step`
   */
  minDuration?: number

  /**
   * The events (`v-model`)
   */
  modelValue?: IEventCalendarEvent[]

  /**
   * Hides the header with the range and its navigation
   */
  noHeader?: boolean

  /**
   * Hides the line that marks the current time
   */
  noNowIndicator?: boolean

  /**
   * Whether events on one day may overlap (they share the day's width). When they can't, a drag stops at a neighbour.
   * Read once, when the calendar mounts
   */
  overlap?: boolean

  /**
   * Nothing can be drawn, moved, resized or deleted. Events can still be focused and clicked
   */
  readonly?: boolean

  /**
   * The hour the body scrolls to when it mounts. Defaults to the first event of the range, or `startHour`
   */
  scrollToHour?: number

  /**
   * The first hour shown, 0 to 23
   */
  startHour?: number

  /**
   * What every start and end snaps to and how far an arrow key moves an event, in minutes
   */
  step?: number

  /**
   * IANA time zone the events are shown and returned in. Defaults to the browser's
   */
  timeZone?: string

  /**
   * Shows and returns the events in UTC (`timeZone` wins)
   */
  utc?: boolean

  /**
   * The first day of the range
   */
  weekStartsOn?: DayEnum

  ui?: IEventCalendarUi
}
