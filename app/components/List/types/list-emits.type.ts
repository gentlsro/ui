// Types
import type { IListProps } from './list-props.type'
import type { IListItem } from './list-item.type'
import type { IListItemToAdd } from './list-item-to-add.type'

export type IListEmits = {
  (e: 'update:search', value: IListProps['search']): void
  (e: 'update:addedItems', value: IListProps['addedItems']): void
  (e: 'update:selection', value: IListProps['selection']): void
  /** The `searchConfig.fnc` (local search) failed */
  (e: 'error:search', error: unknown): void
  /** A `loadData.fnc` call failed: the first page, the next page, a refresh or a remote search */
  (e: 'error:load', error: unknown): void
  (e: 'submit'): void
  (e: 'select:item', item: IListItem): void
  (e: 'unselect:item', item: IListItem): void
  (e: 'add:item', item: IListItemToAdd): void
  (e: 'remove:item', item: IListItemToAdd): void
  (e: 'click:item', row: IListItem): void
  (e: 'click:group', row: IGroupRow): void
  (e: 'change:contentSize', payload: { height: number }): void
  (e: 'move:item', payload: { item: any, items: any[] }): void
  (e: 'fetch:data', payload: {
    itemsFetched: IItem[]
    hasMore: boolean
    isFetchMore?: boolean
    currentItems: IItem[]
    totalRows: number
  }): void
}
