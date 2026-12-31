import { get } from '#layers/utilities/shared/utils/object-path'
import type { ExtendedDataType } from '$dataType'
import type { ITableGroupBy } from '../../Table/types/table-group.type'
import { toZonedDateTime } from '#layers/utilities/shared/utils/date'
import { isSerializedInstant } from '#layers/utilities/shared/utils/is-wall-clock-date'
import { tableGroupValueKind, tableToGroupValue } from '../../Table/functions/table-group-value'
import { isPivotNumericGrouping, resolvePivotGrouping } from './pivot-grouping'

const PIVOT_DATE_DATA_TYPE_RE = /^(?:date|datetime|timestamp|fullDateTime|yearMonth)(?:Simple)?$/
const PIVOT_NUMBER_DATA_TYPE_RE = /^number(?:Simple)?$/
const PIVOT_PLAIN_FIELD_RE = /^[^.[\]]+$/

export type IPivotGroupKeyResolver<T = IItem> = (item: T) => string
export type IPivotGroupKeyComparator = (a: string, b: string) => number

/**
 * How group keys read dates and numbers. The worker cannot read the Utilities
 * config, so the main thread resolves the type lists and passes them on.
 */
export type IPivotGroupKeyOptions = {
  /** Date data types, app-extended ones included (`getDateTypes`) */
  dateTypes?: ExtendedDataType[]
  /** Number data types, app-extended ones included (`getNumberDataTypes`) */
  numberTypes?: ExtendedDataType[]
  /**
   * IANA zone whose midnight starts a date group and in which date filters read instants;
   * `undefined` is the zone the code runs in
   */
  timeZone?: string
}

type IPivotFieldGroupKeyOptions = IPivotGroupKeyOptions & {
  /** The field's own grouping (`PivotItem.by`) */
  by?: ITableGroupBy
}

/** Whether the field is a date: without a grouping of its own it groups by day */
export function isPivotDateDataType(dataType?: ExtendedDataType, options?: IPivotGroupKeyOptions) {
  if (!dataType) {
    return false
  }

  return PIVOT_DATE_DATA_TYPE_RE.test(dataType) || !!options?.dateTypes?.includes(dataType)
}

function isPivotNumberDataType(dataType?: ExtendedDataType, options?: IPivotGroupKeyOptions) {
  if (!dataType) {
    return false
  }

  return PIVOT_NUMBER_DATA_TYPE_RE.test(dataType) || !!options?.numberTypes?.includes(dataType)
}

/**
 * The start of the value's day: in `timeZone` when given, else in the zone the code runs in.
 * Only a serialized instant (a timestamp, a string with a zone) moves into that zone. A date
 * without a zone (`2026-01-02`) is read as written there, and a `Date` or `Temporal` object keeps
 * its own calendar day: it is usually built in the zone the code runs in, such as local midnight,
 * and moving it would put it on the previous or next day while the browser hydrates server HTML.
 */
function getPivotDayStart(value: Datetime, timeZone?: string) {
  if (!timeZone) {
    return toZonedDateTime(value)?.startOfDay().epochMilliseconds ?? Number.NaN
  }

  const date = toZonedDateTime(value)

  if (!date) {
    return Number.NaN
  }

  if (isSerializedInstant(value)) {
    return date.withTimeZone(timeZone).startOfDay().epochMilliseconds
  }

  return date.toPlainDate().toZonedDateTime(timeZone).epochMilliseconds
}

/**
 * Reads a field the way lodash `get` does, skipping the path parsing for plain keys
 */
export function createPivotFieldReader<T>(field: ObjectKey<T> | PropertyKey) {
  if (typeof field === 'string' && !PIVOT_PLAIN_FIELD_RE.test(field)) {
    return (item: T): unknown => get(item, field)
  }

  return (item: T): unknown => (item as Record<PropertyKey, unknown> | null | undefined)?.[field]
}

/**
 * Resolves the group key of a row/column field: by its grouping (`by`), else dates group by day timestamp
 *
 * Every consumer (aggregation, row tree, column tree) must use the same resolver,
 * otherwise group paths and aggregated values stop matching.
 */
export function createPivotGroupKeyResolver<T>(
  field: ObjectKey<T> | PropertyKey,
  dataType?: ExtendedDataType,
  options?: IPivotFieldGroupKeyOptions,
): IPivotGroupKeyResolver<T> {
  const read = createPivotFieldReader<T>(field)
  const timeZone = options?.timeZone
  const grouping = resolvePivotGrouping({ by: options?.by, dataType })

  if (grouping) {
    const kind = tableGroupValueKind({ dataType })
    const zone = timeZone ?? Temporal.Now.timeZoneId()

    return item => String(grouping.key(tableToGroupValue(read(item), kind, zone), item as IItem) ?? '')
  }

  if (!isPivotDateDataType(dataType, options)) {
    return item => {
      const value = read(item)

      return value == null ? '' : String(value)
    }
  }

  return item => {
    const value = read(item)

    if (value == null) {
      return ''
    }

    // Like `getDateSimpleValue` (whose module pulls in the Nuxt-bound `useDateUtils`), in the grouping zone
    const timestamp = getPivotDayStart(value as Datetime, timeZone)

    return Number.isFinite(timestamp) ? String(timestamp) : ''
  }
}

/**
 * The value a group key stands for, for display: date keys are day timestamps and turn back into a number
 * (formatting the key string would read its digits as `YYYYMMDD…`), the empty date key into `null`.
 * Other keys are returned as they are.
 */
export function getPivotGroupKeyValue(
  key: string,
  dataType?: ExtendedDataType,
  options?: IPivotGroupKeyOptions,
): unknown {
  if (!isPivotDateDataType(dataType, options)) {
    return key
  }

  const timestamp = key === '' ? Number.NaN : Number(key)

  return Number.isFinite(timestamp) ? timestamp : null
}

function compareStrings(a: string, b: string) {
  if (a === b) {
    return 0
  }

  return a < b ? -1 : 1
}

function toFiniteNumber(key: string) {
  return key === '' ? Number.NaN : Number(key)
}

/**
 * Numeric keys sort by value; empty and non-numeric keys sort first, as strings
 */
function compareNumericKeys(a: string, b: string) {
  const aNumber = toFiniteNumber(a)
  const bNumber = toFiniteNumber(b)
  const isANumber = Number.isFinite(aNumber)
  const isBNumber = Number.isFinite(bNumber)

  if (isANumber && isBNumber) {
    return aNumber - bNumber || compareStrings(a, b)
  }

  if (isANumber !== isBNumber) {
    return isANumber ? 1 : -1
  }

  return compareStrings(a, b)
}

function createLocaleComparator(locale: string): IPivotGroupKeyComparator {
  let collator: Intl.Collator

  try {
    collator = new Intl.Collator(locale)
  } catch {
    return compareStrings
  }

  // Keys the locale considers equal (e.g. composed vs. decomposed accents) still get a stable order
  return (a, b) => collator.compare(a, b) || compareStrings(a, b)
}

/**
 * Number and date keys sort by value; text keys by the rules of `locale` (e.g. Czech `Č` after `C`, `ch` after `h`),
 * or by character code without one
 */
export function getPivotGroupKeyComparator(
  dataType?: ExtendedDataType,
  locale?: string,
  options?: IPivotFieldGroupKeyOptions,
): IPivotGroupKeyComparator {
  const grouping = resolvePivotGrouping({ by: options?.by, dataType })

  if (grouping?.compare) {
    return isPivotNumericGrouping(grouping) ? compareNumericKeys : compareStrings
  }

  if (isPivotDateDataType(dataType, options) || isPivotNumberDataType(dataType, options)) {
    return compareNumericKeys
  }

  return locale ? createLocaleComparator(locale) : compareStrings
}
