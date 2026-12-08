// Models
import type { PivotItem } from '../models/pivot-item.model'

// Functions
import { getActivePivotFilterItems } from './pivot-filter-items'

/**
 * Filters the rows by the Pivot's active filters on the main thread.
 * `timeZone` is the zone date filters read instants in (`groupKeys.timeZone`),
 * so they keep the rows the worker and the server keep.
 */
export function applyPivotDataFilters<T extends IItem>(
  data: T[],
  items: PivotItem<T>[],
  options?: { timeZone?: string },
): T[] {
  const filters = getActivePivotFilterItems(items)

  if (!filters.length) {
    return data
  }

  const { filterData } = useFiltering()

  return filterData(data, filters, 'id', { timeZone: options?.timeZone })
}
