import { isFilterValueValid } from '../../QueryBuilder/functions/query-builder-validation'

// Types
import type { ITableFilterItem } from '../types/table-filter-item.type'
import type { IQueryBuilderRow } from '../../QueryBuilder/types/query-builder-row-props.type'

// Constants
const NON_VALUE_COMPARATORS = getNonValueComparators()
const SELECTOR_COMPARATORS = getSelectorComparators()

export function tableSerializeFilters(
  filtersOrQueryBuilder: Array<ITableFilterItem | IQueryBuilderRow>,
): string {
  return filtersOrQueryBuilder
    .map(row => {
      // Group
      if ('isGroup' in row) {
        const condition = row.condition.toLowerCase()
        const children = tableSerializeFilters(row.children)

        // A group whose filters all have no value is left out, negated ones too
        if (!children) {
          return undefined
        }

        return `${condition}(${children})`
      }

      const item = row as ITableFilterItem
      if (NON_VALUE_COMPARATORS.includes(item.comparator)) {
        return `[${item.filterField ?? item.field}].[${item.comparator}]`
      }
      if (!isFilterValueValid(item.comparator, item.value)) {
        return undefined
      }

      let val: string | number = item.value

      // Date
      if (isTemporalDate(item.value)) {
        val = toPlainDate(item.value)?.toString() ?? String(item.value)
      }

      // Array
      if (Array.isArray(item.value)) {
        // A comma (or a backslash) inside a value is escaped, so the value stays one when read back
        val = `(${item.value.map(v => String(v).replace(/[\\,]/g, '\\$&')).join(',')})`
      }

      // Includes comma & is SELECTOR_COMPARATOR
      const isSelectorComparator = SELECTOR_COMPARATORS
        .includes(item.comparator)

      if (
        typeof item.value === 'string'
        && item.value.includes(',')
        && isSelectorComparator
      ) {
        val = `(${item.value})`
      }

      // A `]` inside the value would end it, so it's doubled
      return `[${item.filterField ?? item.field}].[${item.comparator}].[${String(val).replaceAll(']', ']]')}]`
    })
    .filter(Boolean)
    .join(',')
}
