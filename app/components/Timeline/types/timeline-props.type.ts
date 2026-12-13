import type { TimelineController, TimelineOrientation, TimelineStatus } from '@ui-sdk/vue/timeline'
import type { ITimelineColorRole, ITimelineUi } from '../timeline.theme'

/** An event's colour: a role token (`danger` and `success` are the gentl-solid names of `negative` and `positive`) */
export type ITimelineColor = ITimelineColorRole | 'danger' | 'success'

export type ITimelineItem = {
  /**
   * Unique, stable value for keyed updates and `focus(id)`
   */
  id: string

  /**
   * The event's name (also its accessible name when the `heading` slot renders something richer)
   */
  title: string

  /**
   * ISO date, local date-time or timestamp with an offset. An event without one shows no time
   */
  time?: string

  /**
   * Text under the title; the `content` slot replaces it
   */
  description?: string

  /**
   * `complete`, `current` or `upcoming`: styles the marker (a check when complete) and is announced to screen readers.
   * The `current` one gets `aria-current="step"` and takes the tab stop first
   */
  status?: TimelineStatus

  /**
   * Icon class shown in the marker in place of the status dot or check (`i-lucide:git-commit`); the `marker` slot
   * wins over it
   */
  icon?: string

  /**
   * Tints the marker and the line after a complete event
   * @default 'primary'
   */
  color?: ITimelineColor
}

export type ITimelineProps = {
  /**
   * The events, in order along the rail
   */
  items: readonly ITimelineItem[]

  /**
   * Accessible name of the timeline (required)
   */
  ariaLabel: string

  /**
   * Which way the events run, which also picks the arrow keys
   * @default 'vertical'
   */
  orientation?: TimelineOrientation

  /**
   * Whether the arrow keys wrap from the last event to the first
   * @default true
   */
  loop?: boolean

  /**
   * Makes the timeline a feed of articles with PageUp / PageDown navigation
   */
  feed?: boolean

  /**
   * Marks the feed busy (`aria-busy`) and disables the load-more button while more events load
   */
  busy?: boolean

  /**
   * Shows the load-more button after a `feed` while more events are available; it emits `loadMore`
   */
  hasMore?: boolean

  /**
   * Which side of the rail the events take: `start` puts the markers first (left, or above on a horizontal
   * timeline) and the events after them, `end` the other way round, `alternate` switches side from event to event
   * @default 'start'
   */
  align?: 'start' | 'end' | 'alternate'

  /**
   * `stacked` puts the time under the title; `opposite` puts it on the rail's other side
   * @default 'stacked'
   */
  timePlacement?: 'stacked' | 'opposite'

  /**
   * `outline` rings the markers; `solid` fills them with the event's colour
   * @default 'outline'
   */
  variant?: 'outline' | 'solid'

  /**
   * Marker size and text size
   * @default 'md'
   */
  size?: 'sm' | 'md' | 'lg'

  /**
   * Renders the titles as headings of this level (feeds read better by heading). Default: plain text
   */
  headingLevel?: 2 | 3 | 4 | 5 | 6

  /**
   * IANA zone for offset timestamps and their relative day labels
   * @default 'UTC'
   */
  timeZone?: string

  /**
   * ISO calendar date for relative day labels (within a week of it), shared by server and client. A timestamp counts
   * as its day in `timeZone`; a value that is not a date leaves the labels absolute
   */
  relativeTo?: string

  /**
   * Formats an event's time instead of the built-in labels
   */
  formatTime?: (time: string, context: { locale: string, timeZone?: string }) => string

  /**
   * A controller from ui-sdk's `createTimelineController()`; its `focus(id)` moves focus to an event. The
   * component's exposed `focus(id)` does the same without one
   */
  controller?: TimelineController

  /**
   * Classes for the parts, merged over `timelineTheme`: `base` (the root), `item`, `rail`, `marker`, `dot`,
   * `connector`, `body`, `opposite`, `title`, `time`, `description`, `actions`, `loadMore`. One that conflicts with a
   * default replaces it. A part given here replaces that part's class from the app config (`timeline.props.ui`)
   */
  ui?: ITimelineUi
}
