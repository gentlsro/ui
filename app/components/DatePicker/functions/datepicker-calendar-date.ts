/**
 * The calendar date (`YYYY-MM-DD`) of an instant in the IANA `timeZone`, or in
 * the zone the code runs in. The pickers compare days by this text, so a day
 * read in another zone does not depend on the zone its cells were built in.
 */
export function getCalendarDateString(value?: Datetime, timeZone?: string) {
  if (value === undefined) {
    return today(timeZone).toString()
  }

  return toPlainDate(value, { timeZone })?.toString() ?? ''
}

type ShownZoneOptions = {
  utc?: boolean

  /** The display zone, see `useDisplayTimeZone` */
  timeZone?: string
}

/**
 * The zone a picker shows a value in: the display zone for a serialized
 * instant in a local picker, so a picker hydrating server HTML from another
 * zone reads it in the server's zone; `undefined` for anything else, which is
 * read in UTC or in the zone the code runs in.
 */
export function getShownTimeZone(value: Datetime, options: ShownZoneOptions) {
  return !options.utc && isSerializedInstant(value) ? options.timeZone : undefined
}

/** The calendar date (`YYYY-MM-DD`) a picker shows a value on. */
export function getShownDateString(value: Datetime, options: ShownZoneOptions) {
  const shownTimeZone = getShownTimeZone(value, options)

  return shownTimeZone
    ? getCalendarDateString(value, shownTimeZone)
    : toPlainDate(value, { utc: !!options.utc })?.toString() ?? ''
}
