import { ComparatorEnum } from '$comparatorEnum'

// Types
import type { ITableGroupBy, ITableGroupColumn, ITableGrouping, ITableGroupKey } from '../types/table-group.type'
import type { ITableGroupValueKind } from './table-group-value'
import type { ITableBandEdges } from './table-group-bands'
import type { ITableDateGroupBy } from './table-group-date'

// Functions
import { tableEdgeBands, tableWidthBands } from './table-group-bands'
import { TABLE_DATE_GROUP_BYS, tableDateGroupings } from './table-group-date'
import { tableFormatGroupNumber } from './table-group-key'
import { tableGroupValueKind, tableToText } from './table-group-value'
import { tableGroupEmptyFilter, tableGroupFilterCond } from './table-group-filter-item'

/**
 * A date-time as its wall clock in the Table's zone, with the offset only where the zone repeats that wall clock
 * (the hour a DST change turns back): 01:30 EDT and 01:30 EST are two instants, so two groups
 */
function zonedKey(value: Temporal.ZonedDateTime): string {
  const wallClock = value.toPlainDateTime()
  const earlier = wallClock.toZonedDateTime(value.timeZoneId, { disambiguation: 'earlier' })
  const later = wallClock.toZonedDateTime(value.timeZoneId, { disambiguation: 'later' })

  return earlier.offsetNanoseconds === later.offsetNanoseconds
    ? wallClock.toString()
    : value.toString({ timeZoneName: 'never' })
}

/** The value as a key: scalars as they are, Temporal and dates as ISO text, other objects as JSON */
function valueKey(value: unknown): ITableGroupKey {
  if (value == null || typeof value === 'string' || typeof value === 'boolean') {
    return value ?? null
  }

  if (typeof value === 'number') {
    return Number.isNaN(value) ? null : value
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString()
  }

  if (typeof value === 'object') {
    const tag = Object.prototype.toString.call(value)

    if (tag === '[object Temporal.ZonedDateTime]') {
      return zonedKey(value as Temporal.ZonedDateTime)
    }

    // Temporal values print as ISO; plain objects as JSON
    if (tag.startsWith('[object Temporal.')) {
      return (value as { toString: () => string }).toString()
    }

    try {
      return JSON.stringify(value) ?? null
    } catch {
      return null
    }
  }

  return String(value as bigint)
}

const valueGrouping: ITableGrouping = {
  id: 'value',
  label: 'Value',
  labelKey: 'table.granularity.value',
  key: valueKey,
  keyLabel: (key, ctx) => {
    const formatted = ctx.format?.(key)

    if ((typeof formatted === 'string' && formatted !== '') || typeof formatted === 'number') {
      return String(formatted)
    }

    return typeof key === 'number' ? tableFormatGroupNumber(key, ctx.locale) : String(key)
  },
  monotonic: true,
  toFilter: (key, column) => {
    if (key == null) {
      return tableGroupEmptyFilter(column)
    }

    return [tableGroupFilterCond(column, typeof key === 'boolean' ? ComparatorEnum.IS : ComparatorEnum.EQUAL, key)]
  },
}

const FIRST_GRAPHEME = /^\P{M}\p{M}*/u

const firstLetterGrouping: ITableGrouping = {
  id: 'firstLetter',
  label: 'First letter',
  labelKey: 'table.granularity.firstLetter',
  key: value => {
    // NFC first, so a decomposed "C" + caron is the same letter as "Č"
    const text = tableToText(value)?.trim().normalize('NFC')

    if (!text) {
      return null
    }

    return (FIRST_GRAPHEME.exec(text)?.[0] ?? text).toUpperCase()
  },
  monotonic: true,
  toFilter: (key, column) => key == null
    ? tableGroupEmptyFilter(column)
    : [tableGroupFilterCond(column, ComparatorEnum.STARTS_WITH, String(key))],
}

/** The built-in groupings; a column's default `groupings` come from its `dataType` (`tableDefaultGroupings`) */
export const tableGroupings = {
  value: valueGrouping,
  date: (options: { only?: ITableGroupBy[] } = {}): ITableGrouping[] =>
    TABLE_DATE_GROUP_BYS.filter(by => !options.only || options.only.includes(by)).map(by => tableDateGroupings[by]),
  /**
   * `bands(10_000)`: id `band:10000`. `bands(10_000, 5_000)`: edges at 5,000, 15,000 …, id `band:10000:5000`.
   * `bands({ edges, labels, id, label })`: your own breaks
   */
  bands: (bands: number | ITableBandEdges, start?: number): ITableGrouping =>
    typeof bands === 'number' ? tableWidthBands(bands, start) : tableEdgeBands(bands),
  firstLetter: firstLetterGrouping,
  /** Your own key and label */
  custom: <T = IItem>(grouping: ITableGrouping<T>): ITableGrouping<T> => grouping,
}

const BUILT_INS = new Set<object>([valueGrouping, firstLetterGrouping, ...Object.values(tableDateGroupings)])

/**
 * A grouping's name: a built-in's from its translation key ("Bands of 10,000" in the locale), any other's own
 * `label`. A grouping the app builds from a built-in (`{ ...tableGroupings.value, label: 'Status' }`) keeps its label
 */
export function tableGroupingLabel(
  grouping: Pick<ITableGrouping<any>, 'id' | 'label' | 'labelKey' | 'labelParams'>,
  translate?: (key: string, params?: Record<string, unknown>) => string,
  locale?: string,
): string {
  const builtIn = BUILT_INS.has(grouping) || String(grouping.id).startsWith('band:')

  if (builtIn && grouping.labelKey && translate) {
    const params = Object.fromEntries(
      Object.entries(grouping.labelParams ?? {})
        .map(([name, value]) => [name, typeof value === 'number' ? tableFormatGroupNumber(value, locale) : value]),
    )

    return translate(grouping.labelKey, params)
  }

  return typeof grouping.label === 'function' ? grouping.label() : grouping.label
}

const DATE_ONLY: readonly ITableDateGroupBy[] = [
  'year',
  'quarter',
  'month',
  'week',
  'day',
  'quarterOfYear',
  'monthOfYear',
  'dayOfWeek',
]

const YEAR_MONTH: readonly ITableDateGroupBy[] = ['year', 'quarter', 'month', 'quarterOfYear', 'monthOfYear']

const GROUPINGS_BY_KIND: Partial<Record<ITableGroupValueKind, () => ITableGrouping[]>> = {
  text: () => [valueGrouping, firstLetterGrouping],
  datetime: () => [valueGrouping, ...tableGroupings.date()],
  date: () => [valueGrouping, ...tableGroupings.date({ only: [...DATE_ONLY] })],
  yearMonth: () => [valueGrouping, ...tableGroupings.date({ only: [...YEAR_MONTH] })],
}

/**
 * A column's groupings: by its data type (text adds `firstLetter`, dates the date parts, `datetime` also `hour`),
 * replaced by `column.groupings` when it is a list, edited by it when it is a function
 */
export function tableDefaultGroupings<T = IItem>(
  column: Pick<ITableGroupColumn<T>, 'dataType' | 'groupings'>,
): ITableGrouping<T>[] {
  const defaults = (GROUPINGS_BY_KIND[tableGroupValueKind(column)]?.() ?? [valueGrouping]) as ITableGrouping<T>[]

  if (Array.isArray(column.groupings)) {
    return column.groupings
  }

  return column.groupings ? column.groupings(defaults) : defaults
}

const BAND_BY = /^band:([^:]+)(?::([^:]+))?$/

/**
 * The grouping `by` names on `column`, or `undefined` when the column does not offer it. Number columns accept any
 * `band:<width>` or `band:<width>:<start>` (the menu's custom bands), whatever their list says
 */
export function tableResolveGrouping<T = IItem>(
  column: Pick<ITableGroupColumn<T>, 'dataType' | 'groupings'>,
  by: ITableGroupBy,
): ITableGrouping<T> | undefined {
  const found = tableDefaultGroupings(column).find(grouping => grouping.id === by)

  if (found) {
    return found
  }

  const match = BAND_BY.exec(by)
  const width = Number(match?.[1])
  const start = match?.[2] === undefined ? 0 : Number(match[2])

  if (tableGroupValueKind(column) === 'number' && Number.isFinite(width) && width > 0 && Number.isFinite(start)) {
    // The grouping carries the canonical id (`band:1e3` is `band:1000`); normalizing a level takes it
    return tableWidthBands(width, start) as ITableGrouping<T>
  }

  return undefined
}

/** Whether the Group by menu offers the column: `groupable`, else every data column that is not `nonInteractive` */
export function tableIsGroupableColumn(column: Pick<ITableGroupColumn, 'groupable' | 'isHelperCol' | 'nonInteractive'>) {
  return column.groupable ?? !(column.isHelperCol || column.nonInteractive)
}
