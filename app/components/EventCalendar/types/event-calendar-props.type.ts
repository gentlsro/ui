// Types
import type {
  EventCalendarView,
  IEventCalendarEvent,
  IEventCalendarRange,
  IEventCalendarResource,
} from './event-calendar-event.type'
import type { IEventCalendarUi } from '../event-calendar.theme'

// Models
import type { DayEnum } from '#layers/utilities/app/enums/day.enum'

export type IEventCalendarProps = {
  /**
   * In the resources view, whether an event may move to a resource. The others fade while it is dragged. Without it, to any
   */
  canMoveTo?: (event: IEventCalendarEvent, resource: IEventCalendarResource) => boolean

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
   * Any day of the range to show (`v-model:date`): the week or month around it, or the first day of a `days` or
   * `timeline` range. Defaults to today
   */
  date?: Datetime

  /**
   * How many days the `days` view shows, from `date`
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
   * The last hour shown (exclusive), 1 to 24, in the hour views and a one-day timeline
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
   * The height of one hour in vertical hour views, in px
   */
  hourHeight?: number

  /**
   * The width of one hour in the timeline, in px
   */
  hourWidth?: number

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
   * How many event bars a month day shows before `+N more`; `auto` as many as the calendar's height fits, at least 3
   */
  monthEventLimit?: number | 'auto'

  /**
   * Hides the header with the range and its navigation
   */
  noHeader?: boolean

  /**
   * Hides the line that marks the current time
   */
  noNowIndicator?: boolean

  /**
   * In day, days and week views, show days as columns (vertical) or rows sharing a fitted time axis (horizontal)
   */
  orientation?: 'vertical' | 'horizontal'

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
   * The rows of the timeline view and the columns of the resources view. Their events are those whose `resourceId` names one
   */
  resources?: IEventCalendarResource[]

  /**
   * The hour to scroll to in vertical hour views and the timeline. Defaults to the first event of the range, or `startHour`
   */
  scrollToHour?: number

  /**
   * The first hour shown, 0 to 23, in the hour views and a one-day timeline
   */
  startHour?: number

  /**
   * What every start and end snaps to and how far an arrow key moves an event, in minutes
   */
  step?: number

  /**
   * How many days the timeline view shows, from `date`. With more than one, each day shows all 24 hours
   */
  timelineDays?: number

  /**
   * IANA time zone the events are shown and returned in. Defaults to the browser's
   */
  timeZone?: string

  /**
   * Shows and returns the events in UTC (`timeZone` wins)
   */
  utc?: boolean

  /**
   * What the calendar shows (`v-model:view`): `day`, `week`, `days`, `month`, `timeline` or `resources`
   */
  view?: EventCalendarView

  /**
   * The views the header offers to switch between. Defaults to day, week and month, and the timeline with `resources`.
   * An empty list hides the switch
   */
  views?: EventCalendarView[]

  /**
   * The first day of the week and month views
   */
  weekStartsOn?: DayEnum

  ui?: IEventCalendarUi
}
