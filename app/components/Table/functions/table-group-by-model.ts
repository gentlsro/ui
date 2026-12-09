// The Group by menu's logic, ported from gentl-solid's `table-group-by-model.ts`: adding, moving and removing levels,
// the grouping a column starts with, how many groups a grouping makes of the loaded rows, and the band preview. Pure
import type { ITableGroupColumn, ITableGrouping, ITableGroupKey, ITableGroupLevel } from '../types/table-group.type'

import { tableCompareGroupKeys } from './table-group-key'
import { tableGroupKeyReader } from './table-group-model'

function isSameLevel(level: ITableGroupLevel, field: string, by: string) {
  return level.field === field && (level.by ?? 'value') === by
}

/** The index of the level that groups `field` by `by`, `-1` when none does */
export function tableGroupLevelIndex(levels: readonly ITableGroupLevel[], field: string, by: string) {
  return levels.findIndex(level => isSameLevel(level, field, by))
}

/** `levels` with `level` added last; the same levels when its `field:by` is in them or `maxLevels` are reached */
export function tableAddGroupLevel(
  levels: readonly ITableGroupLevel[],
  level: ITableGroupLevel,
  maxLevels: number,
): ITableGroupLevel[] {
  if (levels.length >= maxLevels || tableGroupLevelIndex(levels, level.field, level.by ?? 'value') !== -1) {
    return [...levels]
  }

  return [...levels, level]
}

/** `levels` with the level at `from` moved to `to` (clamped); the same order for a move off either end */
export function tableMoveGroupLevel(levels: readonly ITableGroupLevel[], from: number, to: number): ITableGroupLevel[] {
  const next = [...levels]
  const target = Math.max(0, Math.min(levels.length - 1, to))

  if (from < 0 || from >= levels.length || target === from) {
    return next
  }

  const [moved] = next.splice(from, 1)
  next.splice(target, 0, moved!)

  return next
}

/**
 * The grouping a column is grouped by from the header menu: a date column's `year` (its exact value is rarely a
 * useful group), else its first grouping
 */
export function tablePreferredGrouping<T = IItem>(groupings: readonly ITableGrouping<T>[]) {
  return groupings.find(grouping => grouping.id === 'year') ?? groupings[0]
}

/** The distinct keys `grouping` makes of `rows`, in first-seen order, the empty group's `null` included */
export function tableGroupKeysOf<T = IItem>(
  rows: readonly T[],
  options: { column: ITableGroupColumn<T>, grouping: ITableGrouping<T>, timeZone: string },
): ITableGroupKey[] {
  const read = tableGroupKeyReader(options.column, options.grouping, options)
  const seen = new Map<string, ITableGroupKey>()

  for (const row of rows) {
    const key = read(row)
    const text = key == null ? '' : `${typeof key}:${String(key)}`

    if (!seen.has(text)) {
      seen.set(text, key)
    }
  }

  return [...seen.values()]
}

/**
 * The first groups `keys` make, labelled and in key order, joined by ` · `, then `…` when there are more: "40,000–49,999
 * · 50,000–59,999 · 60,000–69,999 …". The empty group is left out
 */
export function tableGroupPreviewText<T = IItem>(
  keys: readonly ITableGroupKey[],
  grouping: ITableGrouping<T>,
  options: { column: ITableGroupColumn<T>, locale?: string, count?: number },
): string {
  const count = options.count ?? 3
  const sorted = keys.filter(key => key != null).toSorted(grouping.compare ?? tableCompareGroupKeys(options.locale))
  const labels = sorted
    .slice(0, count)
    .map(key => grouping.keyLabel?.(key, { level: 1, count: 0, locale: options.locale, column: options.column }) ?? String(key))

  return sorted.length > count ? `${labels.join(' · ')} …` : labels.join(' · ')
}

// Round widths: 1, 2, 2.5 or 5 times a power of ten
const NICE_STEPS = [1, 2, 2.5, 5]

/** The smallest round width at least `raw` (`raw` > 0) */
function roundWidthAtLeast(raw: number) {
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = NICE_STEPS.find(candidate => candidate * power >= raw) ?? 10

  // 2.5 × 10⁻² is 0.025000000000000001 in binary: back to the width it names
  return Number((step * power).toPrecision(12))
}

/**
 * The band widths the Group by menu suggests for a number column: round widths (1, 2, 2.5 or 5 × 10ⁿ) that cut the
 * range of `values` into at most 10 and at most 4 bands, narrowest first. Whole numbers get whole widths above 1 (a
 * band of 1 is the value itself). Nothing for fewer than two distinct numbers
 */
export function tableSuggestedBandWidths(values: readonly unknown[]): number[] {
  let min = Number.POSITIVE_INFINITY
  let max = Number.NEGATIVE_INFINITY
  let whole = true

  for (const value of values) {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      continue
    }

    min = Math.min(min, value)
    max = Math.max(max, value)
    whole &&= Number.isInteger(value)
  }

  if (!(max > min)) {
    return []
  }

  return [10, 4]
    .map(bands => roundWidthAtLeast((max - min) / bands))
    .filter(width => !whole || (Number.isInteger(width) && width > 1))
}
