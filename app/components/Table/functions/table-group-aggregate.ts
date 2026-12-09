// Types
import type { ITableAggregate, ITableAggregateSummary, ITableGroupColumn } from '../types/table-group.type'

// Functions
import { tableToNumber } from './table-group-value'

// A column's aggregate over a group's rows (as gentl-solid's `table-group-aggregate.ts`): COUNT, SUM, MEDIAN and
// AVERAGE as Pivot computes them, plus MIN and MAX, or the column's own function.

export type ITableResolvedAggregate<T = IItem> = Exclude<ITableAggregate<T>, string>

/** The aggregate in its object form: `'SUM'` is `{ summary: 'SUM' }` */
export function tableResolveAggregate<T = IItem>(aggregate: ITableAggregate<T>): ITableResolvedAggregate<T> {
  return typeof aggregate === 'string' ? { summary: aggregate } : aggregate
}

/** A row's value of a column, dotted fields included */
export function tableColumnValue(row: unknown, field: string): unknown {
  if (row == null) {
    return undefined
  }

  if (field in (row as object)) {
    return (row as Record<string, unknown>)[field]
  }

  return field.split('.').reduce<unknown>((value, part) => (value == null ? undefined : (value as Record<string, unknown>)[part]), row)
}

function isTemporal(value: unknown, name?: string) {
  return Object.prototype.toString.call(value).startsWith(`[object Temporal.${name ?? ''}`)
}

const DATE_TIME_TEXT = /^[+-]?\d{4,6}-\d{2}-\d{2}[T ]/

/** Milliseconds since the epoch, sub-millisecond digits kept as a fraction */
const epochOf = (value: Temporal.Instant | Temporal.ZonedDateTime) => Number(value.epochNanoseconds) / 1e6

/** Date-time text with an offset (`…Z`, `…-05:00`) as its instant; `undefined` for any other text */
function instantOf(text: string): number | undefined {
  if (!DATE_TIME_TEXT.test(text)) {
    return undefined
  }

  try {
    return epochOf(Temporal.Instant.from(text.replace(' ', 'T')))
  } catch {
    return undefined
  }
}

/**
 * A value as a point to order: numbers (numeric text too), dates and date-time text with an offset by their
 * instant, other text as it is
 */
function orderValue(value: unknown): number | string | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.getTime()
  }

  if (isTemporal(value, 'ZonedDateTime') || isTemporal(value, 'Instant')) {
    return epochOf(value as Temporal.Instant)
  }

  const number = tableToNumber(value)

  if (number != null) {
    return number
  }

  if (typeof value === 'string' && value !== '') {
    return instantOf(value) ?? value
  }

  // Temporal plain values (PlainDate, PlainDateTime) order by their ISO text
  return isTemporal(value) ? String(value) : null
}

/** Two aggregate values: numbers before text, `null` last. For a level's `orderBy: { field }` */
export function tableCompareAggregateValues(a: unknown, b: unknown): number {
  const left = orderValue(a)
  const right = orderValue(b)

  if (left == null || right == null) {
    return (left == null ? 1 : 0) - (right == null ? 1 : 0)
  }

  if (typeof left === 'number' && typeof right === 'number') {
    return left - right
  }

  if (typeof left !== typeof right) {
    return typeof left === 'number' ? -1 : 1
  }

  if (left === right) {
    return 0
  }

  return left < right ? -1 : 1
}

function extreme(values: readonly unknown[], sign: 1 | -1): unknown {
  let best: unknown = null

  for (const value of values) {
    if (orderValue(value) != null && (best === null || sign * tableCompareAggregateValues(value, best) < 0)) {
      best = value
    }
  }

  return best
}

function median(numbers: number[]) {
  const sorted = [...numbers].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)

  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2
}

function summarize(summary: ITableAggregateSummary, values: readonly unknown[]): unknown {
  if (summary === 'MIN' || summary === 'MAX') {
    return extreme(values, summary === 'MIN' ? 1 : -1)
  }

  const numbers = values.map(tableToNumber).filter((value): value is number => value != null)

  if (!numbers.length) {
    return null
  }

  const sum = numbers.reduce((total, value) => total + value, 0)

  if (summary === 'AVERAGE') {
    return sum / numbers.length
  }

  return summary === 'MEDIAN' ? median(numbers) : sum
}

/**
 * `column.aggregate` over `rows` (`undefined` without one). COUNT counts the rows, as Pivot does. SUM, AVERAGE and
 * MEDIAN read the numbers (numeric text too) and skip the rest; MIN and MAX also order dates and text and return the
 * value itself. Every summary but COUNT is `null` when no value is left
 */
export function tableComputeAggregate<T = IItem>(rows: readonly T[], column: ITableGroupColumn<T>): unknown {
  if (!column.aggregate) {
    return undefined
  }

  const { summary } = tableResolveAggregate(column.aggregate)

  if (typeof summary === 'function') {
    return summary(rows, column)
  }

  if (summary === 'COUNT') {
    return rows.length
  }

  return summarize(summary, rows.map(row => tableColumnValue(row, column.field)))
}

/**
 * What a column's aggregate is called: `name` starts its accessible name ("Sum of Salary") and `caption` is shown
 * before the value ("sum"). `aggregate.label` replaces both summaries' words; a function summary without a label is
 * named by the column alone. `translate` reads `table.aggregate.*`
 */
export function tableAggregateNames<T = IItem>(
  aggregate: ITableAggregate<T>,
  options: { column: string, translate: (key: string, params?: Record<string, unknown>) => string },
): { name: string, caption: string } {
  const { column, translate } = options
  const resolved = tableResolveAggregate(aggregate)
  const given = typeof resolved.label === 'function' ? resolved.label() : resolved.label

  if (typeof resolved.summary === 'function') {
    return given
      ? { name: translate('table.aggregate.of', { summary: given, column }), caption: given }
      : { name: column, caption: '' }
  }

  return {
    name: translate('table.aggregate.of', {
      summary: given ?? translate(`table.aggregate.name.${resolved.summary}`),
      column,
    }),
    caption: given ?? translate(`table.aggregate.caption.${resolved.summary}`),
  }
}
