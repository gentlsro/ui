// Types
import type { ITableGroupBy, ITableGrouping, ITableGroupKey, ITableGroupLabelContext } from '../types/table-group.type'

// Functions
import { tableCompareIsoKeys, tableCompareNumberKeys } from './table-group-key'
import { tableGroupDateBound, tableGroupEmptyFilter, tableGroupRangeFilter } from './table-group-filter-item'

// The date groupings (as gentl-solid's `table-group-date.ts`): truncations with ISO keys (`2024`, `2024-Q3`,
// `2024-11`, `2024-W46`, `2024-11-04`, `2024-11-04T09`) and cyclic parts (`monthOfYear`, `dayOfWeek`), labelled with
// the locale; a label leaves out what a coarser level of the same field above it already says.

type DateValue = Temporal.PlainDate | Temporal.PlainDateTime | Temporal.ZonedDateTime | Temporal.PlainYearMonth

type Truncation = 'year' | 'quarter' | 'month' | 'week' | 'day' | 'hour'

export type ITableDateGroupBy = Truncation | 'quarterOfYear' | 'monthOfYear' | 'dayOfWeek'

export const TABLE_DATE_GROUP_BYS: readonly ITableDateGroupBy[] = [
  'year',
  'quarter',
  'month',
  'week',
  'day',
  'hour',
  'quarterOfYear',
  'monthOfYear',
  'dayOfWeek',
]

const TEMPORAL_DATES = new Set(['PlainDate', 'PlainDateTime', 'ZonedDateTime', 'PlainYearMonth'])

function isDateValue(value: unknown): value is DateValue {
  return TEMPORAL_DATES.has(Object.prototype.toString.call(value).slice(17, -1))
}

const isTemporal = (value: unknown, name: string) => Object.prototype.toString.call(value) === `[object Temporal.${name}]`

const pad = (value: number, length = 2) => String(value).padStart(length, '0')

const quarterOf = (month: number) => Math.ceil(month / 3)

function plainDateOf(value: DateValue): Temporal.PlainDate {
  if (isTemporal(value, 'PlainDate')) {
    return value as Temporal.PlainDate
  }

  // A month stands for its first day
  return isTemporal(value, 'PlainYearMonth')
    ? (value as Temporal.PlainYearMonth).toPlainDate({ day: 1 })
    : (value as Temporal.PlainDateTime).toPlainDate()
}

const dateFormats = new Map<string, Intl.DateTimeFormat>()

function dateFormat(locale: string | undefined, options: Intl.DateTimeFormatOptions) {
  const cacheKey = `${locale ?? ''}|${JSON.stringify(options)}`
  let format = dateFormats.get(cacheKey)

  if (!format) {
    // The wall-clock parts are written as UTC and read back in UTC, so no zone shifts them
    try {
      format = new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' })
    } catch {
      format = new Intl.DateTimeFormat(undefined, { ...options, timeZone: 'UTC' })
    }

    dateFormats.set(cacheKey, format)
  }

  return format
}

function utcDate(dateTime: Temporal.PlainDateTime) {
  const date = new Date(Date.UTC(2000, dateTime.month - 1, dateTime.day, dateTime.hour))

  // Date.UTC reads years 0–99 as 1900–1999
  date.setUTCFullYear(dateTime.year)

  return date
}

function formatDateTime(start: Temporal.PlainDateTime, locale: string | undefined, options: Intl.DateTimeFormatOptions) {
  return dateFormat(locale, options).format(utcDate(start))
}

/** Localized month names, January first */
export function tableMonthNames(locale: string | undefined, width: 'long' | 'short' = 'long') {
  const format = new Intl.DateTimeFormat(locale, { month: width, timeZone: 'UTC' })

  return Array.from({ length: 12 }, (_, index) => format.format(Date.UTC(2025, index, 1)))
}

/** Localized weekday names, Monday first (ISO day 1) */
export function tableWeekdayNames(locale: string | undefined, width: 'long' | 'short' | 'narrow' = 'long') {
  const format = new Intl.DateTimeFormat(locale, { weekday: width, timeZone: 'UTC' })

  // 2025-01-06 is a Monday
  return Array.from({ length: 7 }, (_, index) => format.format(Date.UTC(2025, 0, 6 + index)))
}

type TruncationSpec = {
  /** Finer truncations have a higher rank; a coarser ancestor of the same field drops its part from the label */
  rank: number
  key: (value: DateValue) => string
  start: (key: string) => Temporal.PlainDateTime
  step: Temporal.DurationLike
  label: (start: Temporal.PlainDateTime, ctx: { locale?: string, coarser?: Truncation }) => string
}

function isoWeekStart(yearOfWeek: number, week: number) {
  const fourth = Temporal.PlainDate.from({ year: yearOfWeek, month: 1, day: 4 })

  return fourth.subtract({ days: fourth.dayOfWeek - 1 }).add({ weeks: week - 1 })
}

const dayStart = (date: Temporal.PlainDate) => date.toPlainDateTime({ hour: 0 })

const TRUNCATIONS: Record<Truncation, TruncationSpec> = {
  year: {
    rank: 1,
    key: value => pad(value.year, 4),
    start: key => dayStart(Temporal.PlainDate.from({ year: Number(key), month: 1, day: 1 })),
    step: { years: 1 },
    label: (start, { locale }) => formatDateTime(start, locale, { year: 'numeric' }),
  },
  quarter: {
    rank: 2,
    key: value => `${pad(value.year, 4)}-Q${quarterOf(value.month)}`,
    start: key => {
      const [year, quarter] = key.split('-Q').map(Number)

      return dayStart(Temporal.PlainDate.from({ year: year!, month: (quarter! - 1) * 3 + 1, day: 1 }))
    },
    step: { months: 3 },
    label: (start, { coarser }) => {
      const quarter = `Q${quarterOf(start.month)}`

      return coarser ? quarter : `${quarter} ${start.year}`
    },
  },
  month: {
    rank: 3,
    key: value => `${pad(value.year, 4)}-${pad(value.month)}`,
    start: key => dayStart(Temporal.PlainYearMonth.from(key).toPlainDate({ day: 1 })),
    step: { months: 1 },
    label: (start, { locale, coarser }) =>
      formatDateTime(start, locale, coarser ? { month: 'long' } : { month: 'long', year: 'numeric' }),
  },
  week: {
    // Between month and day: a week is not inside a month, but under one its year is known
    rank: 3.5,
    key: value => {
      const date = plainDateOf(value)

      return `${pad(date.yearOfWeek ?? date.year, 4)}-W${pad(date.weekOfYear ?? 1)}`
    },
    start: key => {
      const [year, week] = key.split('-W').map(Number)

      return dayStart(isoWeekStart(year!, week!))
    },
    step: { weeks: 1 },
    label: (start, { locale, coarser }) => {
      const options: Intl.DateTimeFormatOptions = coarser
        ? { month: 'short', day: 'numeric' }
        : { year: 'numeric', month: 'short', day: 'numeric' }

      return dateFormat(locale, options).formatRange(utcDate(start), utcDate(start.add({ days: 6 })))
    },
  },
  day: {
    rank: 4,
    key: value => plainDateOf(value).toString(),
    start: key => dayStart(Temporal.PlainDate.from(key)),
    step: { days: 1 },
    label: (start, { locale, coarser }) => {
      const options: Record<string, Intl.DateTimeFormatOptions> = {
        none: { year: 'numeric', month: 'long', day: 'numeric' },
        year: { month: 'long', day: 'numeric' },
        quarter: { month: 'long', day: 'numeric' },
        month: { weekday: 'short', month: 'short', day: 'numeric' },
        week: { weekday: 'short', month: 'short', day: 'numeric' },
      }

      return formatDateTime(start, locale, options[coarser ?? 'none']!)
    },
  },
  hour: {
    rank: 5,
    key: value => {
      const hour = isTemporal(value, 'PlainDateTime') || isTemporal(value, 'ZonedDateTime')
        ? (value as Temporal.PlainDateTime).hour
        : 0

      return `${plainDateOf(value).toString()}T${pad(hour)}`
    },
    start: key => Temporal.PlainDateTime.from(`${key}:00`),
    step: { hours: 1 },
    label: (start, { locale, coarser }) => {
      if (coarser === 'day') {
        return formatDateTime(start, locale, { hour: 'numeric' })
      }

      const options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', hour: 'numeric' }

      return formatDateTime(start, locale, coarser ? options : { ...options, year: 'numeric' })
    },
  },
}

const isTruncation = (by: ITableGroupBy): by is Truncation => Object.hasOwn(TRUNCATIONS, by)

/** The finest ancestor level that truncates the same field more coarsely, whose part the label then leaves out */
function coarserAncestor(by: Truncation, ctx: ITableGroupLabelContext): Truncation | undefined {
  let found: Truncation | undefined

  for (const item of ctx.parent?.path ?? []) {
    if (
      item.field === ctx.column.field
      && isTruncation(item.by)
      && TRUNCATIONS[item.by].rank < TRUNCATIONS[by].rank
      && (!found || TRUNCATIONS[item.by].rank > TRUNCATIONS[found].rank)
    ) {
      found = item.by
    }
  }

  return found
}

/** Where a truncation key's span starts, and where the next one does; `null` for a key it cannot have made */
export function tableDateGroupSpan(by: ITableGroupBy, key: ITableGroupKey) {
  if (!isTruncation(by)) {
    return null
  }

  try {
    const start = TRUNCATIONS[by].start(String(key))

    return { start, end: start.add(TRUNCATIONS[by].step) }
  } catch {
    return null
  }
}

function truncationGrouping(by: Truncation): ITableGrouping {
  const spec = TRUNCATIONS[by]

  return {
    id: by,
    label: by,
    labelKey: `table.granularity.${by}`,
    key: value => (isDateValue(value) ? spec.key(value) : null),
    keyLabel: (key, ctx) => {
      const start = tableDateGroupSpan(by, key)?.start

      return start ? spec.label(start, { locale: ctx.locale, coarser: coarserAncestor(by, ctx) }) : String(key)
    },
    compare: tableCompareIsoKeys,
    monotonic: true,
    toFilter: (key, column, ctx) => {
      if (key == null) {
        return tableGroupEmptyFilter(column)
      }

      const span = tableDateGroupSpan(by, key)

      if (!span) {
        throw new RangeError(`"${String(key)}" is not a ${by} key`)
      }

      return tableGroupRangeFilter(
        column,
        tableGroupDateBound(span.start, column, ctx),
        tableGroupDateBound(span.end, column, ctx),
      )
    },
  }
}

/** A cyclic date part (`monthOfYear`): its keys repeat every year, so sorting by the field does not order them */
function cyclicGrouping(
  by: Exclude<ITableDateGroupBy, Truncation>,
  read: (value: DateValue) => number,
  label: (key: number, locale: string | undefined) => string,
): ITableGrouping {
  return {
    id: by,
    label: by,
    labelKey: `table.granularity.${by}`,
    key: value => (isDateValue(value) ? read(value) : null),
    keyLabel: (key, ctx) => (typeof key === 'number' ? label(key, ctx.locale) : String(key)),
    compare: tableCompareNumberKeys,
    monotonic: false,
  }
}

export const tableDateGroupings: Record<ITableDateGroupBy, ITableGrouping> = {
  year: truncationGrouping('year'),
  quarter: truncationGrouping('quarter'),
  month: truncationGrouping('month'),
  week: truncationGrouping('week'),
  day: truncationGrouping('day'),
  hour: truncationGrouping('hour'),
  quarterOfYear: cyclicGrouping('quarterOfYear', value => quarterOf(value.month), key => `Q${key}`),
  monthOfYear: cyclicGrouping(
    'monthOfYear',
    value => value.month,
    (key, locale) => tableMonthNames(locale)[key - 1] ?? String(key),
  ),
  dayOfWeek: cyclicGrouping(
    'dayOfWeek',
    value => plainDateOf(value).dayOfWeek,
    (key, locale) => tableWeekdayNames(locale)[key - 1] ?? String(key),
  ),
}
