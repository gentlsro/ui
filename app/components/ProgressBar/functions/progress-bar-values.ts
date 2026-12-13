// Types
import type { IProgressBarColor } from '../progress-bar.theme'
import type { IProgressBarDetails } from '../types/progress-bar-props.type'

export type IProgressBarStatus = 'indeterminate' | 'progressing' | 'complete'

export type IProgressBarValues = IProgressBarDetails & {
  status: IProgressBarStatus

  /** The buffer between `min` and `max`, from 0 to 100, never below the value; null without one */
  bufferPercent: number | null
}

type IProgressBarValuesOptions = {
  progress?: number | null
  min?: number
  max?: number
  buffer?: number
  indeterminate?: boolean
}

function finite(value: unknown, fallback: number) {
  const n = Number(value)

  return value !== null && value !== '' && Number.isFinite(n) ? n : fallback
}

function clamp(n: number, low: number, high: number) {
  return Math.min(high, Math.max(low, n))
}

function percentBetween(value: number, min: number, max: number) {
  if (max <= min) {
    return value >= max ? 100 : 0
  }

  return clamp(((value - min) / (max - min)) * 100, 0, 100)
}

/**
 * The bar's numbers: the value clamped to `min`..`max` (a missing `progress` reads as `min`, `null` as
 * indeterminate), where it sits as a percent, the buffer's percent and the status
 */
export function resolveProgressBarValues(options: IProgressBarValuesOptions): IProgressBarValues {
  const min = finite(options.min, 0)
  const max = Math.max(min, finite(options.max, 100))
  const indeterminate = !!options.indeterminate || options.progress === null

  if (indeterminate) {
    return { value: null, percent: null, min, max, indeterminate, status: 'indeterminate', bufferPercent: null }
  }

  const value = clamp(finite(options.progress, min), min, max)
  const percent = percentBetween(value, min, max)
  const bufferPercent = isNil(options.buffer)
    ? null
    : Math.max(percent, percentBetween(finite(options.buffer, min), min, max))

  return {
    value,
    percent,
    min,
    max,
    indeterminate,
    status: value >= max ? 'complete' : 'progressing',
    bufferPercent,
  }
}

/** The colour for a value: the one whose threshold is the highest the value has reached, else `color` */
export function resolveProgressBarColor(
  color: IProgressBarColor,
  options: { value: number | null, thresholds?: Partial<Record<NonNullable<IProgressBarColor>, number>> },
): IProgressBarColor {
  const { value, thresholds } = options

  if (isNil(value) || !thresholds) {
    return color
  }

  let reached: { color: IProgressBarColor, at: number } | undefined

  for (const [name, at] of Object.entries(thresholds)) {
    if (Number.isFinite(at) && value >= at && (!reached || at >= reached.at)) {
      reached = { color: name as IProgressBarColor, at }
    }
  }

  return reached?.color ?? color
}

/** How full each of `count` equal segments is, from 0 to 100, for a bar `percent` full */
export function getProgressBarSegmentFills(percent: number | null, count: number) {
  return Array.from({ length: count }, (_, index) => {
    return isNil(percent) ? 0 : clamp(percent * count - index * 100, 0, 100)
  })
}

/** The default value text: the percent in the locale, as `75%` (`75 %` in Czech) */
export function formatProgressBarPercent(percent: number, locale?: string) {
  return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(percent / 100)
}
