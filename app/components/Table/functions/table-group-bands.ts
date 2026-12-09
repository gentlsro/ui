import { ComparatorEnum } from '$comparatorEnum'

// Types
import type { ITableGrouping } from '../types/table-group.type'

// Functions
import { tableCompareNumberKeys, tableFormatGroupNumber } from './table-group-key'
import { tableToNumber } from './table-group-value'
import { tableGroupEmptyFilter, tableGroupFilterCond, tableGroupRangeFilter } from './table-group-filter-item'

/** The decimals of `width` as written (`0.25` has 2, `1e-7` has 7) */
function decimalsOf(width: number) {
  const [mantissa = '', exponent = '0'] = String(width).split('e')

  return Math.max(0, (mantissa.split('.')[1] ?? '').length - Number(exponent))
}

/** `index × width` rounded to the width's decimals, so `0.1` bands start at `0.3`, not `0.30000000000000004` */
function roundToWidth(value: number, width: number) {
  return Number(value.toFixed(Math.min(decimalsOf(width), 100)))
}

/** The start of the band `value` falls into: `[start, start + width)`. Negative values band downwards */
export function tableBandStart(value: number, width: number): number {
  let index = Math.floor(value / width)

  // The quotient's rounding error can cross an edge either way (`0.3 / 0.1` is 2.9999999999999996): the rounded
  // edges decide, the same ones a band's filter compares with
  if (roundToWidth((index + 1) * width, width) <= value) {
    index += 1
  } else if (roundToWidth(index * width, width) > value) {
    index -= 1
  }

  return roundToWidth(index * width, width) || 0
}

/** Where a band starts and where the next one does */
export type ITableBandSpan = { start: number, end: number }

/**
 * Bands of `width` whose edges fall on `start + n × width`. Id `band:<width>`, or `band:<width>:<start>` when the
 * bands do not start at a multiple of the width
 */
export function tableWidthBands(width: number, start = 0): ITableGrouping & { span: (key: number) => ITableBandSpan } {
  if (!Number.isFinite(width) || width <= 0) {
    throw new RangeError(`A band width must be a positive number, not ${width}`)
  }

  if (!Number.isFinite(start)) {
    throw new RangeError(`A band start must be a finite number, not ${start}`)
  }

  // Only the start's offset within one band matters: 25,000 bands from 30,000 are the ones from 5,000
  const precision = decimalsOf(width) >= decimalsOf(start) ? width : start
  const offset = roundToWidth(start - Math.floor(start / width) * width, precision) % width || 0
  const end = (key: number) => roundToWidth(key + width, precision)

  return {
    id: offset ? `band:${width}:${offset}` : `band:${width}`,
    label: offset ? `Bands of ${width} from ${offset}` : `Bands of ${width}`,
    labelKey: offset ? 'table.granularity.bandsFrom' : 'table.granularity.bands',
    labelParams: { n: width, start: offset },
    key: value => {
      const number = tableToNumber(value)

      return number == null ? null : roundToWidth(tableBandStart(number - offset, width) + offset, precision) || 0
    },
    keyLabel: (key, ctx) => {
      if (typeof key !== 'number') {
        return String(key)
      }

      // Whole bands read as whole numbers: 40,000–49,999
      const last = Number.isInteger(width) && Number.isInteger(key) ? key + width - 1 : end(key)

      return `${tableFormatGroupNumber(key, ctx.locale)}–${tableFormatGroupNumber(last, ctx.locale)}`
    },
    compare: tableCompareNumberKeys,
    monotonic: true,
    toFilter: (key, column) => {
      if (key == null) {
        return tableGroupEmptyFilter(column)
      }

      if (typeof key !== 'number') {
        throw new RangeError(`"${String(key)}" is not a band key`)
      }

      return tableGroupRangeFilter(column, key, end(key))
    },
    span: key => ({ start: key, end: end(key) }),
  }
}

export type ITableBandEdges = { edges: number[], labels?: string[], id?: string, label?: string | (() => string) }

/** Bands between `edges`: key 0 is below the first edge, key `edges.length` from the last one up */
export function tableEdgeBands(options: ITableBandEdges): ITableGrouping {
  const edges = [...new Set(options.edges.filter(Number.isFinite))].sort((a, b) => a - b)

  return {
    id: options.id ?? 'bands',
    label: options.label ?? 'Bands',
    key: value => {
      const number = tableToNumber(value)

      return number == null ? null : edges.filter(edge => edge <= number).length
    },
    keyLabel: (key, ctx) => {
      if (typeof key !== 'number') {
        return String(key)
      }

      const given = options.labels?.[key]

      if (given != null) {
        return given
      }

      const format = (value: number) => tableFormatGroupNumber(value, ctx.locale)

      if (key === 0) {
        return `< ${format(edges[0]!)}`
      }

      if (key === edges.length) {
        return `≥ ${format(edges.at(-1)!)}`
      }

      return `${format(edges[key - 1]!)}–${format(edges[key]!)}`
    },
    compare: tableCompareNumberKeys,
    monotonic: true,
    toFilter: (key, column) => {
      if (key == null) {
        return tableGroupEmptyFilter(column)
      }

      if (typeof key !== 'number' || !Number.isInteger(key) || key < 0 || key > edges.length) {
        throw new RangeError(`"${String(key)}" is not a band of ${edges.join(', ')}`)
      }

      return [
        ...(key > 0 ? [tableGroupFilterCond(column, ComparatorEnum.GREATER_THAN_OR_EQUAL, edges[key - 1])] : []),
        ...(key < edges.length ? [tableGroupFilterCond(column, ComparatorEnum.LESS_THAN, edges[key])] : []),
      ]
    },
  }
}
