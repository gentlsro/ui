export type ITableEmits<T extends IItem = any> = {
  (e: 'click:row', payload: { ev?: MouseEvent, row: T }): void
  (
    e: 'resize:column',
    payload: {
      column: TableColumn<any>
      columns: TableColumn<any>[]
      width: number
    }): void
  (e: 'select:columns', payload: { columns: TableColumn<any>[] }): void
}
