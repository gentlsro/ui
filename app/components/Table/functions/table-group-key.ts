// Types
import type { ITableGroupKey, ITableGroupPathItem } from '../types/table-group.type'

function compareText(a: string, b: string) {
  if (a === b) {
    return 0
  }

  return a < b ? -1 : 1
}

export const tableCompareNumberKeys = (a: ITableGroupKey, b: ITableGroupKey) => Number(a) - Number(b)

export const tableCompareIsoKeys = (a: ITableGroupKey, b: ITableGroupKey) => compareText(String(a), String(b))

const collators = new Map<string | undefined, Intl.Collator>()

function collatorFor(locale: string | undefined) {
  let collator = collators.get(locale)

  if (!collator) {
    try {
      collator = new Intl.Collator(locale)
    } catch {
      collator = new Intl.Collator()
    }

    collators.set(locale, collator)
  }

  return collator
}

/**
 * The default key order: numbers by value and first, booleans false first, then text by the locale's collation
 * (code units break its ties). The empty key is the caller's
 */
export function tableCompareGroupKeys(locale?: string): (a: ITableGroupKey, b: ITableGroupKey) => number {
  const collator = collatorFor(locale)

  return (a, b) => {
    if (typeof a === 'number' && typeof b === 'number') {
      return a - b
    }

    if (typeof a === 'number' || typeof b === 'number') {
      return typeof a === 'number' ? -1 : 1
    }

    if (typeof a === 'boolean' && typeof b === 'boolean') {
      return Number(a) - Number(b)
    }

    const left = String(a)
    const right = String(b)

    return collator.compare(left, right) || compareText(left, right)
  }
}

/** `''`, `undefined` and `NaN` are the empty group's `null` */
export function tableNormalizeGroupKey(key: ITableGroupKey | undefined): ITableGroupKey {
  return key == null || key === '' || (typeof key === 'number' && Number.isNaN(key)) ? null : key
}

export const tableEncodeGroupKey = (key: ITableGroupKey) => (key == null ? '' : encodeURIComponent(String(key)))

/**
 * A group's id: `field:by=key` per level from the outermost, joined by `/`, keys URI-encoded (`''` for the empty
 * group). Stable across loads, so `collapsedGroups` survives a refetch. Keys with the same text are one group
 */
export function tableGroupId(path: readonly ITableGroupPathItem[]): string {
  return path.map(item => `${item.field}:${item.by}=${tableEncodeGroupKey(item.key)}`).join('/')
}

const numberFormats = new Map<string | undefined, Intl.NumberFormat>()

export function tableFormatGroupNumber(value: number, locale: string | undefined) {
  let format = numberFormats.get(locale)

  if (!format) {
    try {
      format = new Intl.NumberFormat(locale)
    } catch {
      format = new Intl.NumberFormat()
    }

    numberFormats.set(locale, format)
  }

  return format.format(value)
}
