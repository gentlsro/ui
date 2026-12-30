import type { TableColumn } from '../models/table-column.model'

export type ITableStateColumn = Pick<TableColumn, 'field' | 'frozen' | 'hidden' | 'width'>
  & {
    /** `null` when the user cleared the sort; missing when nothing was saved, so the default sort applies */
    sort?: TableColumn['sort'] | null
    sortOrder?: number | null
    filters?: Pick<TableColumn['filters'][0], 'comparator' | 'dataType' | 'field' | 'filterField' | 'id' | 'nonInteractive' | 'value'>[]
  }
