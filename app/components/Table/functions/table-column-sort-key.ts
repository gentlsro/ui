// Models
import type { TableColumn } from '../models/table-column.model'

/**
 * Helper columns are always pinned before any other column
 */
export const TABLE_HELPER_COL_SORT = -1000

type ISortableColumn = Pick<TableColumn, 'isHelperCol' | '_internalSort'> & { hidden?: boolean }

/**
 * Returns the key the columns are ordered by. Helper columns always win over
 * the (possibly restored) `_internalSort`. Hidden columns and columns without
 * any sort go last: a layout saved before hiding a column kept its old position
 */
export function tableColumnSortKey(col: ISortableColumn) {
  if (col.isHelperCol) {
    return TABLE_HELPER_COL_SORT
  }

  return col.hidden ? Number.MAX_SAFE_INTEGER : (col._internalSort ?? Number.MAX_SAFE_INTEGER)
}

/**
 * Comparator for ordering the table columns
 */
export function tableCompareColumnsBySort(a: ISortableColumn, b: ISortableColumn) {
  return tableColumnSortKey(a) - tableColumnSortKey(b)
}
