import { toPlainDate, toZonedDateTime } from '#layers/utilities/shared/utils/date'
import { isSerializedInstant } from '#layers/utilities/shared/utils/is-wall-clock-date'

/** How far from `relativeTo` a label stays relative ("Yesterday", "In 3 days"); further away it is the date */
const RELATIVE_DAYS = 6

export type ITimelineTimeOptions = {
  /** BCP 47 locale of the labels (`en-US`, `cs-CZ`) */
  locale: string

  /** IANA zone for timestamps with an offset; wall-clock values stay as written. Default `UTC` */
  timeZone?: string

  /**
   * The day labels within a week of read relative to ("Today", "Yesterday, 2:30 PM"): an ISO calendar date, or a
   * timestamp read in `timeZone`. A value that is not a date leaves the labels absolute
   */
  relativeTo?: string
}

/**
 * An event's time label. A date reads as a long date ("November 1, 2026"), a date-time adds its time of day. With
 * `relativeTo`, events within a week of that day read relative to it ("Today", "Yesterday, 2:30 PM", "In 3 days").
 * Text that is not a date comes back unchanged
 */
export function timelineTime(time: string, options: ITimelineTimeOptions) {
  const { locale, relativeTo } = options
  // UTC keeps the wall-clock fields of a value without an offset, including a time a DST transition skips
  const timeZone = isSerializedInstant(time) ? (options.timeZone ?? 'UTC') : 'UTC'
  const date = toZonedDateTime(time, { timeZone })

  if (!date) {
    return time
  }

  const hasClock = time.includes('T')

  const reference = relativeTo ? toPlainDate(relativeTo, { timeZone: options.timeZone ?? 'UTC' }) : undefined

  if (reference) {
    const days = reference.until(date.toPlainDate()).days

    if (Math.abs(days) <= RELATIVE_DAYS) {
      const day = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(days, 'day')
      const label = day.charAt(0).toLocaleUpperCase(locale) + day.slice(1)

      if (!hasClock) {
        return label
      }

      const clock = new Intl.DateTimeFormat(locale, { timeZone, timeStyle: 'short' }).format(date.epochMilliseconds)

      return `${label}, ${clock}`
    }
  }

  const timeStyle = hasClock ? 'short' : undefined

  return new Intl.DateTimeFormat(locale, { timeZone, dateStyle: 'long', timeStyle }).format(date.epochMilliseconds)
}
