import type { ITableLooseRow } from './table-props.type'

export type ITableEmits<T extends IItem = any> = {
  (e: 'click:row', payload: { ev?: MouseEvent, row: ITableLooseRow<T> }): void
  (
    e: 'resize:column',
    payload: {
      column: TableColumn<any>
      columns: TableColumn<any>[]
      width: number
    }): void
  (e: 'select:columns', payload: { columns: TableColumn<any>[] }): void
}
