// Models
import type { TableColumn } from '../models/table-column.model'

export function getStateColumnData(column: TableColumn): ITableStateColumn {
  const colProps = pick(column, ['field', 'frozen', 'hidden', 'width', '_internalSort'])
  const colFilters = column.filters?.map(f => pick(f, ['comparator', 'dataType', 'field', 'filterField', 'id', 'nonInteractive', 'value']))

  // `null` says that the column is not sorted: JSON drops `undefined`, and the default sort would come back
  return { ...colProps, sort: column.sort ?? null, sortOrder: column.sortOrder ?? null, filters: colFilters }
}
