import type { PivotItem } from '../models/pivot-item.model'
import {
  DATA_TYPE_CATEGORY_ORDER,
  DATA_TYPE_META,
  getDataTypeCategory,
} from '../../../functions/data-type-meta'
import type { IDataTypeCategory, IDataTypeMeta } from '../../../functions/data-type-meta'
import {
  getPivotFilterItems,
  getPivotItemsBySingleUsage,
} from './pivot-item-usage'
import { getPivotConfigurationValueEntries } from './pivot-configuration-draft'
import type { IPivotConfigurationRole } from './pivot-configuration-draft'
import { getPivotItemKey } from './pivot-grouping'

export type IPivotDataTypeCategory = IDataTypeCategory
export type IPivotDataTypeMeta = IDataTypeMeta

export type IPivotTextSegment = {
  text: string
  matched: boolean
}

export const PIVOT_DATA_TYPE_ORDER = DATA_TYPE_CATEGORY_ORDER
export const PIVOT_DATA_TYPE_META = DATA_TYPE_META
export const getPivotDataTypeCategory = getDataTypeCategory

/**
 * Returns only the data-type categories actually present in `items`, preserving canonical icon order.
 */
export function getPresentPivotDataTypeFilters<T extends IItem>(items: PivotItem<T>[]) {
  const counts = new Map<IPivotDataTypeCategory, number>()

  for (const item of items) {
    const category = getPivotDataTypeCategory(item.dataType)
    counts.set(category, (counts.get(category) ?? 0) + 1)
  }

  return PIVOT_DATA_TYPE_ORDER
    .filter(category => (counts.get(category) ?? 0) > 0)
    .map(category => ({
      ...PIVOT_DATA_TYPE_META[category],
      count: counts.get(category) ?? 0,
    }))
}

/**
 * Splits `label` into plain and matched segments for safe highlight rendering without `v-html`.
 */
export function splitPivotHighlight(label: string, query: string): IPivotTextSegment[] {
  const trimmed = query.trim()

  if (!trimmed) {
    return [{ text: label, matched: false }]
  }

  const index = label.toLowerCase().indexOf(trimmed.toLowerCase())

  if (index < 0) {
    return [{ text: label, matched: false }]
  }

  const segments: IPivotTextSegment[] = []

  if (index > 0) {
    segments.push({ text: label.slice(0, index), matched: false })
  }

  segments.push({ text: label.slice(index, index + trimmed.length), matched: true })

  if (index + trimmed.length < label.length) {
    segments.push({ text: label.slice(index + trimmed.length), matched: false })
  }

  return segments
}

function getOrderedRoleFields<T extends IItem>(
  items: PivotItem<T>[],
  role: Exclude<IPivotConfigurationRole, 'value'>,
) {
  const list = role === 'row'
    ? getPivotItemsBySingleUsage(items, 'row')
    : role === 'column'
      ? getPivotItemsBySingleUsage(items, 'column')
      : getPivotFilterItems(items)

  return list.map(getPivotItemKey)
}

function countOrderedDiff(appliedKeys: string[], draftKeys: string[]) {
  const appliedSet = new Set(appliedKeys)
  const draftSet = new Set(draftKeys)
  let count = 0

  for (const key of draftKeys) {
    if (!appliedSet.has(key)) {
      count++
    }
  }

  for (const key of appliedKeys) {
    if (!draftSet.has(key)) {
      count++
    }
  }

  const commonDraft = draftKeys.filter(key => appliedSet.has(key))
  const commonApplied = appliedKeys.filter(key => draftSet.has(key))

  if (commonDraft.join('\0') !== commonApplied.join('\0')) {
    count++
  }

  return count
}

/**
 * Counts how many layout differences exist between the committed pivot state and the current draft.
 */
export function getPivotConfigurationChangeCount<T extends IItem>(payload: {
  appliedItems: PivotItem<T>[]
  draftItems: PivotItem<T>[]
  appliedValuesOnRows: boolean
  draftValuesOnRows: boolean
}) {
  const { appliedItems, draftItems, appliedValuesOnRows, draftValuesOnRows } = payload
  let changes = 0

  for (const role of ['row', 'column', 'filter'] as const) {
    changes += countOrderedDiff(
      getOrderedRoleFields(appliedItems, role),
      getOrderedRoleFields(draftItems, role),
    )
  }

  const appliedValues = getPivotConfigurationValueEntries(appliedItems)
  const draftValues = getPivotConfigurationValueEntries(draftItems)
  const appliedValueIds = appliedValues.map(entry => entry.id)
  const draftValueIds = draftValues.map(entry => entry.id)

  changes += countOrderedDiff(appliedValueIds, draftValueIds)

  const appliedSummaryById = new Map(
    appliedValues.map(entry => [entry.id, entry.slot.summaryType ?? SummaryEnum.SUM]),
  )

  for (const entry of draftValues) {
    const appliedSummary = appliedSummaryById.get(entry.id)

    if (appliedSummary !== undefined && appliedSummary !== (entry.slot.summaryType ?? SummaryEnum.SUM)) {
      changes++
    }
  }

  const effectiveAppliedVor = appliedValuesOnRows && appliedValues.length >= 2
  const effectiveDraftVor = draftValuesOnRows && draftValues.length >= 2

  if (effectiveAppliedVor !== effectiveDraftVor) {
    changes++
  }

  return changes
}
