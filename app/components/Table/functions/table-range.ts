import { decimalsOf } from '@ui-sdk/core/number'
import type { ITableRangeData } from '../types/table-range.type'

export function tableRangeSummary(data: Exclude<ITableRangeData, readonly number[]>) {
  const { min, max, count, histogram = [] } = data
  const span = max - min
  if (!Number.isFinite(span) || span < 0 || count === 0) {
    return
  }

  const step = 10 ** -Math.max(decimalsOf(min), decimalsOf(max))
  const bounds = { min, max, step, histogram: [], peak: 0, total: 0 }
  if (!span || !histogram.length) {
    return bounds
  }

  let previous = min
  let peak = 0
  let total = 0
  for (const bin of histogram) {
    if (!(bin.from >= previous && bin.to > bin.from && bin.to <= max)
      || !Number.isSafeInteger(bin.count) || bin.count < 0) {
      return bounds
    }

    previous = bin.to
    peak = Math.max(peak, bin.count)
    total += bin.count
  }

  if (!peak || (count !== undefined && count !== total)) {
    return bounds
  }

  return { ...bounds, histogram, peak, total }
}

export function tableLocalRange(data: number[]) {
  const min = data[0]
  const max = data.at(-1)
  if (isNil(min) || isNil(max)) {
    return
  }

  const precision = data.reduce((digits, n) => Math.max(digits, decimalsOf(n)), 0)
  const step = 10 ** -precision
  const size = Math.min(32, Math.round((max - min) / step) + 1)
  const bins = Array.from({ length: size }, () => ({ count: 0, start: 0 }))
  data.forEach((value, index) => {
    const position = max === min ? 0 : (value - min) / (max - min)
    const bin = bins[Math.min(size - 1, Math.floor(position * size))]!
    if (!bin.count) {
      bin.start = index
    }

    bin.count++
  })

  return { min, max, step, bins, peak: Math.max(...bins.map(bin => bin.count)) }
}

// The sorted array lets a drag update only the two cut points and at most 32 bars.
function cutPoint(data: number[], bound: number, inclusive: boolean) {
  let left = 0
  let right = data.length
  while (left < right) {
    const mid = Math.floor((left + right) / 2)
    const value = data[mid]!
    if (value < bound || (inclusive && value === bound)) {
      left = mid + 1
    } else {
      right = mid
    }
  }

  return left
}

export function tableRangePreview(values: number[], data: ReturnType<typeof tableLocalRange>, from?: number, to?: number) {
  const start = cutPoint(values, from ?? -Infinity, false)
  const end = cutPoint(values, to ?? Infinity, true)
  const bars = data?.bins.map((bin, index) => {
    const overlap = Math.min(end, bin.start + bin.count) - Math.max(start, bin.start)

    const selected = Math.max(0, overlap) / (bin.count || 1)

    return {
      left: `${100 * index / data.bins.length}%`,
      width: `${100 / data.bins.length}%`,
      height: `${100 * bin.count / data.peak}%`,
      clipPath: `inset(${100 * (1 - selected)}% 0 0)`,
    }
  })

  return { bars, count: Math.max(0, end - start) }
}

// Partial server bins give an interval, never an exact count.
export function tableRangeBars(data: NonNullable<ReturnType<typeof tableRangeSummary>>, from?: number, to?: number) {
  const span = data.max - data.min

  return data.histogram.map(bin => {
    const width = bin.to - bin.from
    const left = Math.max(0, ((from ?? data.min) - bin.from) / width)
    const right = Math.max(0, (bin.to - (to ?? data.max)) / width)

    return {
      left: `${100 * (bin.from - data.min) / span}%`,
      width: `${100 * width / span}%`,
      height: `${100 * bin.count / data.peak}%`,
      clipPath: `inset(0 ${100 * right}% 0 ${100 * left}%)`,
    }
  })
}
