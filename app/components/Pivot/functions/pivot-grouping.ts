// Types
import type { ITableGrouping } from '../../Table/types/table-group.type'

// Models
import type { PivotItem } from '../models/pivot-item.model'

// Functions
import { tableCompareNumberKeys } from '../../Table/functions/table-group-key'
import { tableResolveGrouping } from '../../Table/functions/table-groupings'

// A row or column field grouped by a part of its value (`by`): the Table's groupings, so both read and label a month
// the same way. The worker loads this module too.

// (any item's field: a key's type depends on the item, and only its text matters here)
type IPivotGroupedField = { field: unknown, by?: PivotItem['by'], dataType?: PivotItem['dataType'] }

/** Tells two entries of one field apart: the field, and its grouping when it has one */
export function getPivotItemKey(item: Pick<IPivotGroupedField, 'field' | 'by'>) {
  return item.by ? `${String(item.field)}:${item.by}` : String(item.field)
}

/** The Table's grouping behind `by`; `undefined` (no `by`, or one the data type lacks) groups as without it */
export function resolvePivotGrouping(field: Pick<IPivotGroupedField, 'by' | 'dataType'>): ITableGrouping | undefined {
  return field.by ? tableResolveGrouping({ dataType: field.dataType }, field.by) : undefined
}

/** Month and weekday numbers and band starts order by number, the other groupings' keys as text */
export function isPivotNumericGrouping(grouping: ITableGrouping) {
  return grouping.compare === tableCompareNumberKeys
}

/**
 * The label of a group whose field has a `by` ("October" under a quarter, "October 2026" on its own), `undefined`
 * for a field without one: its value is formatted instead
 */
export function getPivotGroupLabel(payload: {
  fields: IPivotGroupedField[]
  level: number
  key: string
  locale?: string
}): string | undefined {
  const { fields, level, key, locale } = payload
  const field = fields[level]
  const grouping = field && resolvePivotGrouping(field)

  if (!grouping) {
    return undefined
  }

  if (key === '') {
    return ''
  }

  // (a label reads only the fields and groupings of the levels above, never their keys)
  const path = fields.slice(0, level).map(parent => ({
    field: String(parent.field),
    by: parent.by ?? 'value',
    key: null,
  }))

  return grouping.keyLabel?.(isPivotNumericGrouping(grouping) ? Number(key) : key, {
    level: level + 1,
    count: 0,
    locale,
    column: { field: String(field.field), dataType: field.dataType },
    parent: { path } as never,
  }) ?? key
}
