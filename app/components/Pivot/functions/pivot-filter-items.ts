// Models
import type { PivotItem } from '../models/pivot-item.model'

// Functions
import { isPivotDateDataType } from './pivot-group-key'
import type { IPivotGroupKeyOptions } from './pivot-group-key'

export type IPivotFilterSlot<T extends IItem = IItem> = NonNullable<PivotItem<T>['usage']['filter']>[number]

export function getPivotItemFilterSlots<T extends IItem>(item: PivotItem<T>) {
  return (item.usage.filter ?? []).filter(slot => slot.comparator !== undefined)
}

export function isPivotFilterSlotActive(slot: IPivotFilterSlot) {
  if (!slot.comparator) {
    return false
  }

  if (getNonValueComparators().includes(slot.comparator)) {
    return true
  }

  if (Array.isArray(slot.filterValue)) {
    return slot.filterValue.length > 0
  }

  return !isNil(slot.filterValue) && slot.filterValue !== ''
}

export function hasPivotItemActiveFilters<T extends IItem>(item: PivotItem<T>) {
  return getPivotItemFilterSlots(item).some(isPivotFilterSlotActive)
}

export function getActivePivotFilterItems<T extends IItem>(items: PivotItem<T>[]) {
  const result: FilterItem<T>[] = []

  for (const item of items) {
    for (const slot of getPivotItemFilterSlots(item)) {
      if (!isPivotFilterSlotActive(slot)) {
        continue
      }

      result.push(new FilterItem<T>({
        field: item.field,
        dataType: item.dataType,
        comparator: slot.comparator,
        value: slot.filterValue,
      }))
    }
  }

  return result
}

/** Whether a date field filters the rows; its days depend on the zone, as date groups do */
export function hasPivotActiveDateFilter<T extends IItem>(
  items: PivotItem<T>[],
  options?: IPivotGroupKeyOptions,
) {
  return items.some(item => isPivotDateDataType(item.dataType, options) && hasPivotItemActiveFilters(item))
}
