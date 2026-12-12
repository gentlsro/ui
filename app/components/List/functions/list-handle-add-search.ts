// Types
import type { IListProps } from '../types/list-props.type'
import type { IListItemToAdd } from '../types/list-item-to-add.type'

export function listHandleAddSearch(payload: {
  hasExactMatch: boolean
  itemLabel: IListProps['itemLabel']
  preAddedItem: Ref<IListItemToAdd | undefined>
  search?: string
  addConfig: IListProps['addConfig']
}) {
  const {
    search,
    addConfig,
    hasExactMatch,
    preAddedItem,
    itemLabel = 'label',
  } = payload

  if (!addConfig?.enabled || !search || hasExactMatch) {
    preAddedItem.value = undefined

    return
  }

  const labelKey = typeof itemLabel === 'function' ? 'label' : itemLabel

  const id = preAddedItem.value?.id ?? generateUUID().split('-')[0] as string

  if (preAddedItem.value) {
    preAddedItem.value.label = search
    preAddedItem.value._highlighted = search
    preAddedItem.value.ref = {
      [labelKey]: search,
      id,
    }
  } else {
    preAddedItem.value = {
      _isNew: true,
      id,
      label: search,
      path: '-1',
      index: -1,
      _highlighted: search,
      ref: { id, [labelKey]: search },
    }
  }
}
