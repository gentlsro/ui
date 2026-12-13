// Types
import type { IListItem } from '../../types/list-item.type'
import type { IListProps } from '../../types/list-props.type'
import { getListItemKey } from './get-list-item-key'
import { getListSelectedValues } from './get-list-selected-values'

export function isListItemSelected(payload: {
  item: IListItem
  selection: IListProps['selection']
  itemKey: IListProps['itemKey']
  emptyValue?: unknown
}) {
  const { item, selection, itemKey = 'id', emptyValue } = payload

  const idsSelected = getListSelectedValues(selection, emptyValue)
    .map(s => typeof s === 'object' ? getListItemKey(s, itemKey) : s)
    .filter(key => !isNil(key)) as (string | number)[]

  return idsSelected.includes(item.id)
}
