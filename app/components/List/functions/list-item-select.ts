import type { IListItem } from '../types/list-item.type'
import type { IListEmitFncs } from '../types/list-emit-fncs.type'
import type { IListProps } from '../types/list-props.type'
import type { IListItemToAdd } from '../types/list-item-to-add.type'

// Functions
import { listHandleAdd } from './list-handle-add'
import { getListItemEmitValue, getListItemKey, getListSelectedValues } from './helpers'

// Components
import type { ISearchInputExpose } from '../../Inputs/TextInput/types/search-input-expose.type'

/**
 * A mouse pick returns the focus to the List's search, unless the consumer opted out of focusing it (a sidebar
 * navigation list must not grab the focus on every pick)
 */
export function shouldListPickFocusSearch(
  pointerType: string | undefined,
  searchConfig: IListProps['searchConfig'],
) {
  return pointerType === 'mouse' && searchConfig?.inputProps?.autofocus !== false
}

/**
 * With the selection off, the "new item" row only adds the item (`add:item`, kept in `addedItems` unless
 * `noLocalAdd`); the added items add up as in a multi selection. The search is cleared afterwards
 */
export function listItemAdd(payload: {
  item: IListItemToAdd
  addedItems: Ref<IListItemToAdd[]>
  addConfig: IListProps['addConfig']
  emits: IListEmitFncs
  itemKey?: string
  itemLabel?: IListProps['itemLabel']
  searchInput: ISearchInputExpose | undefined
  validation: IValidation
}) {
  const { item, validation, searchInput, ...rest } = payload

  if (!validation.validate().isValid) {
    return
  }

  listHandleAdd({ ...rest, item, isMulti: true, isSelected: false, isNewItem: true })
  validation.reset()
  nextTick(() => searchInput?.clear(true))
}

export async function listItemSelect(payload: {
  selection: Ref<IListProps['selection']>
  item: IListItem | IListItemToAdd
  itemByKey: Record<string, IItem>
  selectionConfig: IListProps['selectionConfig']
  addConfig: IListProps['addConfig']
  isSelected: boolean
  itemKey?: string
  itemLabel?: IListProps['itemLabel']
  addedItems: Ref<IListItemToAdd[]>
  emits: IListEmitFncs
  searchInput: ISearchInputExpose | undefined
  isAddedItem?: boolean
  clearable?: boolean
  shouldFocusSearch?: boolean
  validation: IValidation
}) {
  const {
    selection,
    item,
    itemByKey,
    selectionConfig,
    isSelected,
    addConfig,
    itemKey = 'id',
    itemLabel = 'label',
    addedItems,
    emits,
    searchInput,
    isAddedItem,
    clearable,
    shouldFocusSearch,
    validation,
  } = payload

  // This is a helper to determine whether the `listHandleAdd` function has been called
  let isAddCalled = false

  const isEmitKey = !!selectionConfig?.emitKey
  const isMulti = selectionConfig?.multi
  const isClearable = isNil(clearable) ? true : clearable
  const emptyValue = selectionConfig?.emptyValue
  const model = getListSelectedValues(selection.value, emptyValue)

  // Unselect
  if (isSelected) {
    emits.unselect(item)

    if (isMulti) {
      const remaining = model.filter(s => getListItemKey(s, itemKey) !== item.id)

      selection.value = remaining.length || emptyValue === undefined ? remaining : emptyValue
    } else if (isClearable) {
      // When the single selection is clearable, it becomes the `emptyValue`
      selection.value = emptyValue
    } else {
      // When the single selection is not clearable, we want to trigger the `selection`
      // event to potentially hide `Menu` or similar
      emits.select(item)
    }
  } else {
    // Select
    if ('_isNew' in item) {
      const { isValid } = validation.validate()

      if (!isValid) {
        return
      }

      isAddCalled = true
      listHandleAdd({
        isMulti,
        isSelected,
        addedItems,
        addConfig,
        item,
        emits,
        isAddedItem,
        itemKey,
        itemLabel,
        isNewItem: '_isNew' in item,
      })
    }

    emits.select(item)

    if (isMulti) {
      selection.value = [
        ...model,
        getListItemEmitValue(item.ref, {
          emitKey: isEmitKey,
          itemKey,
          itemByKey,
        }),
      ]
    } else {
      selection.value = getListItemEmitValue(item.ref, {
        emitKey: isEmitKey,
        itemKey,
        itemByKey,
      })
    }
  }

  validation.reset()

  if (!isAddCalled && ('_isNew' in item || isAddedItem)) {
    listHandleAdd({
      isMulti,
      isSelected,
      addedItems,
      addConfig,
      item,
      emits,
      isAddedItem,
      itemKey,
      itemLabel,
      isNewItem: '_isNew' in item,
    })

    nextTick(() => searchInput?.clear(true))

    return
  }

  if (shouldFocusSearch) {
    searchInput?.select()
  }
}
