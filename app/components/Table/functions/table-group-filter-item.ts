import { ComparatorEnum } from '$comparatorEnum'

// Types
import type { ITableFilterItem } from '../types/table-filter-item.type'
import type { ITableGroupColumn, ITableGroupFilterContext } from '../types/table-group.type'

// Functions
import { tableGroupValueKind } from './table-group-value'

// A group as filters (as gentl-solid's `toFilter`): the items are ANDed, as the column filters of the request are

type FilterColumn = Pick<ITableGroupColumn, 'field' | 'filterField' | 'dataType'>

export const tableGroupFilterField = (column: FilterColumn) => column.filterField ?? column.field

export function tableGroupFilterCond(
  column: FilterColumn,
  comparator: ComparatorEnum,
  value?: unknown,
): ITableFilterItem {
  return {
    field: tableGroupFilterField(column),
    comparator,
    ...(value !== undefined && { value }),
    ...(column.dataType && { dataType: column.dataType }),
  }
}

export const tableGroupEmptyFilter = (column: FilterColumn) => [tableGroupFilterCond(column, ComparatorEnum.IS_EMPTY)]

/** `[start, end)` as two filters */
export function tableGroupRangeFilter(column: FilterColumn, start: unknown, end: unknown) {
  return [
    tableGroupFilterCond(column, ComparatorEnum.GREATER_THAN_OR_EQUAL, start),
    tableGroupFilterCond(column, ComparatorEnum.LESS_THAN, end),
  ]
}

/**
 * A date span's bound as the filter value: a calendar day (`2024-11-01`) for `date` and `yearMonth` columns, an
 * instant (`2024-10-31T23:00:00Z`) for date-times, the wall clock placed in the Table's time zone
 */
export function tableGroupDateBound(
  dateTime: Temporal.PlainDateTime,
  column: FilterColumn,
  ctx: ITableGroupFilterContext,
): string {
  if (tableGroupValueKind(column) === 'datetime') {
    return dateTime.toZonedDateTime(ctx.timeZone).toInstant().toString()
  }

  return dateTime.toPlainDate().toString()
}
