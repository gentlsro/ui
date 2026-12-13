// Types
import type { IListItem } from './list-item.type'
import type { IListProps } from './list-props.type'

export type IListSlots = {
  'noData'?: () => any
  'loading'?: () => any
  'search-error'?: (props: { error: unknown }) => any
  /** A failed `loadData.fnc` call; `retry` repeats it */
  'load-error'?: (props: { error: unknown, retry: () => Promise<void> }) => any
  'move-handle'?: () => any

  'search': (props: {
    ui?: IListProps['ui']
    searchConfig?: IListProps['searchConfig']
  }) => any
  'search-right'?: () => any

  'content': (props: {
    ui?: IListProps['ui']
    scrollerConfig?: IListProps['scrollerConfig']
  }) => any

  'item'?: (props: {
    row: IListItem
    index: number
    isDisabled?: boolean
    isSelected?: boolean
    isNew?: boolean
    isAdded?: boolean
  }) => any

  'item-group'?: (props: {
    row: IGroupRow
    index: number
  }) => any

  'above'?: (props: {
    items: NonNullable<IListProps['items']>
    listItems: Array<IListItem | IGroupRow>
  }) => any

  'below'?: (props: {
    items: NonNullable<IListProps['items']>
    listItems: Array<IListItem | IGroupRow>
  }) => any
}
