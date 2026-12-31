// Types
import type { ITableGrouping } from '../../Table/types/table-group.type'

// Models
import { PivotItem } from '../models/pivot-item.model'

// Functions
import { tableSuggestedBandWidths } from '../../Table/functions/table-group-by-model'
import {
  tableDefaultGroupings,
  tableGroupingLabel,
  tableGroupings,
  tableResolveGrouping,
} from '../../Table/functions/table-groupings'
import { tableGroupValueKind } from '../../Table/functions/table-group-value'
import { addPivotConfigurationRole } from './pivot-configuration-draft'
import type { IPivotConfigurationRole } from './pivot-configuration-draft'
import { createPivotFieldReader } from './pivot-group-key'

// Choosing how a row or column field groups, in the configuration drawer

// The grouping a date gets when it is added, and each next time it is added
const DATE_ADD_ORDER = ['quarter', 'month', 'week', 'day', 'year']

/** The grouping a field has without `by`: dates group by day, months by month, other values as they are */
function getDefaultGroupingId(item: Pick<PivotItem, 'dataType'>) {
  const kind = tableGroupValueKind(item)

  if (kind === 'yearMonth') {
    return 'month'
  }

  return kind === 'date' || kind === 'datetime' ? 'day' : 'value'
}

function isDateItem(item: Pick<PivotItem, 'dataType'>) {
  return getDefaultGroupingId(item) !== 'value'
}

export function getPivotGroupingId<T extends IItem>(item: PivotItem<T>) {
  return item.by ?? getDefaultGroupingId(item)
}

export function setPivotGrouping<T extends IItem>(item: PivotItem<T>, id: string) {
  item.by = id === getDefaultGroupingId(item) ? undefined : id
}

/** Whether the field can group by more than its value */
export function hasPivotGroupings<T extends IItem>(item: PivotItem<T>) {
  return tableGroupValueKind(item) === 'number' || tableDefaultGroupings({ dataType: item.dataType }).length > 1
}

/** The groupings to choose from; numbers get the band widths that suit `data` */
export function getPivotGroupingOptions<T extends IItem>(item: PivotItem<T>, data: T[]): ITableGrouping[] {
  const groupings = tableDefaultGroupings({ dataType: item.dataType })

  if (tableGroupValueKind(item) === 'number') {
    const widths = tableSuggestedBandWidths(data.map(createPivotFieldReader<T>(item.field)))

    return [...groupings, ...widths.map(width => tableGroupings.bands(width))]
  }

  return isDateItem(item) ? groupings.filter(grouping => grouping.id !== 'value') : groupings
}

export function getPivotGroupingLabel(grouping: ITableGrouping, locale?: string) {
  return tableGroupingLabel(grouping, (key, params) => $t(key, params ?? {}), locale)
}

/** The name of the field's grouping: "Month" */
export function getPivotItemGroupingLabel<T extends IItem>(item: PivotItem<T>, locale?: string) {
  const grouping = tableResolveGrouping({ dataType: item.dataType }, getPivotGroupingId(item))

  return grouping ? getPivotGroupingLabel(grouping, locale) : ''
}

/** The field's label with its grouping, as the Table names a level: "Ordered on · month" */
export function getPivotItemGroupedLabel<T extends IItem>(item: PivotItem<T>, locale?: string) {
  const grouping = item.by && getPivotItemGroupingLabel(item, locale).toLocaleLowerCase(locale)

  return grouping ? `${item._label} · ${grouping}` : item._label
}

/** The groupings the field's other entries in rows and columns already use */
export function getPivotUsedGroupingIds<T extends IItem>(items: PivotItem<T>[], item: PivotItem<T>) {
  return items
    .filter(other => other !== item && other.field === item.field && (other.usage.row || other.usage.column))
    .map(getPivotGroupingId)
}

/**
 * Adds a field to a list. Rows and columns take the same field again: a date, or a field the list already has, gets
 * another entry with the next grouping that is not used yet
 */
export function addPivotConfigurationField<T extends IItem>(payload: {
  items: PivotItem<T>[]
  item: PivotItem<T>
  role: IPivotConfigurationRole
  index: number
  data: T[]
}) {
  const { items, item, role, index, data } = payload

  if (role !== 'row' && role !== 'column') {
    addPivotConfigurationRole({ items, item, role, index })

    return
  }

  const entries = items.filter(entry => entry.field === item.field)
  const isGrouped = (entry: PivotItem<T>) => !!(entry.usage.row || entry.usage.column)
  const isDate = isDateItem(item)
  const needsOwnEntry = isDate ? entries.some(isGrouped) : entries.some(entry => entry.usage[role])

  if (!needsOwnEntry && !isDate) {
    addPivotConfigurationRole({ items, item: entries[0] ?? item, role, index })

    return
  }

  const used = new Set(entries.filter(isGrouped).map(getPivotGroupingId))
  const free = getPivotGroupingOptions(item, data).map(option => option.id).filter(id => !used.has(id))
  const idle = entries.find(entry => !isGrouped(entry))
  const next = idle?.by && !used.has(idle.by)
    ? idle.by
    : (isDate && DATE_ADD_ORDER.find(id => free.includes(id))) || free[0]

  // Every grouping is used: the field only moves
  if (!next) {
    addPivotConfigurationRole({ items, item, role, index })

    return
  }

  let entry = idle

  if (!entry) {
    entry = new PivotItem<T>({ ...item, usage: {} })
    items.splice(items.lastIndexOf(entries.at(-1)!) + 1, 0, entry)
    // (the draft is reactive: its own reference to the entry is the one the lists compare)
    entry = items[items.lastIndexOf(entries.at(-1)!) + 1]!
  }

  setPivotGrouping(entry, next)
  addPivotConfigurationRole({ items, item: entry, role, index })
}
