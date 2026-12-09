// Types
import type { ExtendedDataType } from '$dataType'
import type { ITableGroupColumn } from '../types/table-group.type'

// How grouping reads a column's value: its kind by data type, and dates as Temporal in the Table's time zone (as
// gentl-solid's `@gentl/filters` helpers `toZoned` / `toDay` / `toMonth` / `toNumber` / `toText`).

export type ITableGroupValueKind = 'text' | 'number' | 'date' | 'datetime' | 'yearMonth' | 'boolean' | 'other'

const KINDS: Partial<Record<string, ITableGroupValueKind>> = {
  string: 'text',
  number: 'number',
  percent: 'number',
  decimal: 'number',
  currency: 'number',
  duration: 'number',
  date: 'date',
  datetime: 'datetime',
  timestamp: 'datetime',
  fullDateTime: 'datetime',
  yearMonth: 'yearMonth',
  boolean: 'boolean',
  bool: 'boolean',
}

/** How a column's values compare and group, by its data type (`'stringSimple'` as `'string'`; default text) */
export function tableGroupValueKind(column: Pick<ITableGroupColumn, 'dataType'>): ITableGroupValueKind {
  const dataType = (column.dataType ?? 'string') as ExtendedDataType

  return KINDS[dataType.replace(/Simple$/, '')] ?? 'other'
}

export function tableToNumber(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null
  }

  if (typeof value === 'string' && value.trim() !== '') {
    const number = Number(value)

    return Number.isFinite(number) ? number : null
  }

  return null
}

export function tableToText(value: unknown): string | null {
  if (typeof value === 'string') {
    return value
  }

  return typeof value === 'number' || typeof value === 'boolean' ? String(value) : null
}

const DATE_ONLY = /^[+-]?\d{4,6}-\d{2}-\d{2}$/
const YEAR_MONTH = /^[+-]?\d{4,6}-\d{2}$/
const HAS_OFFSET = /(?:Z|[+-]\d{2}(?::?\d{2})?)(?:\[[^\]]*\])?$/i

const isTemporal = (value: unknown, name: string) => Object.prototype.toString.call(value) === `[object Temporal.${name}]`

/** A date-time as its instant in `timeZone`: text with an offset by its instant, text without one as a wall clock */
export function tableToZoned(value: unknown, timeZone: string): Temporal.ZonedDateTime | null {
  try {
    if (value == null || value === '') {
      return null
    }

    if (isTemporal(value, 'ZonedDateTime')) {
      return (value as Temporal.ZonedDateTime).withTimeZone(timeZone)
    }

    if (isTemporal(value, 'Instant')) {
      return (value as Temporal.Instant).toZonedDateTimeISO(timeZone)
    }

    if (isTemporal(value, 'PlainDateTime')) {
      return (value as Temporal.PlainDateTime).toZonedDateTime(timeZone)
    }

    if (isTemporal(value, 'PlainDate')) {
      return (value as Temporal.PlainDate).toZonedDateTime({ timeZone })
    }

    if (value instanceof Date) {
      return Number.isNaN(value.getTime())
        ? null
        : Temporal.Instant.fromEpochMilliseconds(value.getTime()).toZonedDateTimeISO(timeZone)
    }

    if (typeof value === 'number') {
      return Number.isFinite(value) ? Temporal.Instant.fromEpochMilliseconds(value).toZonedDateTimeISO(timeZone) : null
    }

    if (typeof value === 'string') {
      const text = value.trim().replace(' ', 'T')

      if (DATE_ONLY.test(text)) {
        return Temporal.PlainDate.from(text).toZonedDateTime({ timeZone })
      }

      return HAS_OFFSET.test(text)
        ? Temporal.Instant.from(text.replace(/\[[^\]]*\]$/, '')).toZonedDateTimeISO(timeZone)
        : Temporal.PlainDateTime.from(text).toZonedDateTime(timeZone)
    }
  } catch {
    return null
  }

  return null
}

/** The calendar day of a value in `timeZone`; date-only text is that day as it is */
export function tableToDay(value: unknown, timeZone: string): Temporal.PlainDate | null {
  if (isTemporal(value, 'PlainDate')) {
    return value as Temporal.PlainDate
  }

  if (typeof value === 'string' && DATE_ONLY.test(value.trim())) {
    try {
      return Temporal.PlainDate.from(value.trim())
    } catch {
      return null
    }
  }

  return tableToZoned(value, timeZone)?.toPlainDate() ?? null
}

/** The month of a value in `timeZone`; `YYYY-MM` text is that month as it is */
export function tableToMonth(value: unknown, timeZone: string): Temporal.PlainYearMonth | null {
  if (isTemporal(value, 'PlainYearMonth')) {
    return value as Temporal.PlainYearMonth
  }

  if (typeof value === 'string' && YEAR_MONTH.test(value.trim())) {
    try {
      return Temporal.PlainYearMonth.from(value.trim())
    } catch {
      return null
    }
  }

  return tableToDay(value, timeZone)?.toPlainYearMonth() ?? null
}

/**
 * The value a grouping's `key` gets: `datetime` values as a `ZonedDateTime` in `timeZone`, `date` values as the
 * calendar day in `timeZone`, `yearMonth` values as a `PlainYearMonth` (`null` when unreadable). Other kinds pass
 * through
 */
export function tableToGroupValue(value: unknown, kind: ITableGroupValueKind, timeZone: string): unknown {
  if (kind === 'datetime') {
    return tableToZoned(value, timeZone)
  }

  if (kind === 'date') {
    return tableToDay(value, timeZone)
  }

  if (kind === 'yearMonth') {
    return tableToMonth(value, timeZone)
  }

  return value
}
