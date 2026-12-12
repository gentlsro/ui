// Types
import type { FuseResult } from 'fuse.js'
import type { IListItem } from '../types/list-item.type'
import type { IListProps } from '../types/list-props.type'

// Functions
import { createCollectionQuery } from '../../shared/collection-query'
import { getListItemKey, getListItemLabel } from './helpers'

type ListItemsPayload = {
  itemKey?: string
  itemLabel?: IListProps['itemLabel']
  items: IItem[]
  search?: string
  noFilter?: boolean
  fuseOptions: IFuseOptions
  /** @deprecated Ignored. Built-in transforms run synchronously. */
  useWorker?: boolean
  groupBy?: GroupItem[]
  sortBy: SortItem[]
  searchConfig?: IListProps['searchConfig']
  sortingConfig?: IListProps['sortingConfig']
  addedItemById: Record<string, IListItemToAdd>
}

type ListSearchSource = Pick<ListItemsPayload, 'items' | 'fuseOptions' | 'searchConfig'>

/** Capture Nuxt services during setup; built-in transforms stay synchronous. */
export function useListItemsTransformer(source?: () => ListSearchSource) {
  const { groupData } = useGrouping()
  const searching = useSearching()
  const { sortDataSync } = useSorting()

  function prepareSearch({ items, fuseOptions, searchConfig }: ListSearchSource) {
    return createCollectionQuery(searching, {
      rowsRef: items,
      fuseOptions: searchConfig?.highlight ? { ...fuseOptions, includeMatches: true } : fuseOptions,
      normalizeFnc: searchConfig?.normalizeFnc,
      fuseSearchToken: searchConfig?.fuseSearchToken,
    })
  }

  const indexed = source && computed(() => prepareSearch(source()))

  return function transformListItems(payload: ListItemsPayload) {
    const {
      itemKey = 'id',
      itemLabel = 'label',
      items,
      search,
      noFilter,
      fuseOptions,
      groupBy,
      sortBy,
      searchConfig,
      sortingConfig,
      addedItemById,
    } = payload

    const _extra = { hasExactMatch: false }
    let itemsSearched = toValue(items) as IItem[] | FuseResult<IItem>[]
    const isFuseResult = !searchConfig?.fnc && searchConfig?.enabled && !noFilter

    // Search
    if (searchConfig?.enabled && !noFilter) {
      const searched = searchConfig.fnc
        ? searchConfig.fnc(search, items, _extra)
        : (indexed?.value ?? prepareSearch(payload))(search ?? '', _extra)
      if (!Array.isArray(searched)) {
        return searched.then(finish)
      }
      itemsSearched = searched
    } else {
      _extra.hasExactMatch = items.some(item => {
        return getListItemLabel(item, itemLabel) === search
      })
    }

    return finish(itemsSearched)

    function finish(itemsSearched: IItem[] | FuseResult<IItem>[]) {
      let _items: Array<IListItem | IGroupRow> = itemsSearched.map((item, index) => {
        const hit = isFuseResult ? item as FuseResult<IItem> : undefined
        const row = hit?.item ?? item
        const label = getListItemLabel(row, itemLabel)
        const id = getListItemKey(row, itemKey)

        if (searchConfig?.fnc && label === search) {
          _extra.hasExactMatch = true
        }

        return {
          ref: row,
          id,
          label,
          _highlighted: label,
          _matches: searchConfig?.highlight ? hit?.matches : undefined,
          index,
          path: '',
          _isCreate: !!addedItemById[id],
        }
      })

      // Sorting
      const shouldNotSort = !sortingConfig?.enabled
        || (isFuseResult && fuseOptions.shouldSort)

      const shouldSort = !shouldNotSort

      if (shouldSort) {
        _items = sortDataSync({ rowsRef: _items, columnsRef: sortBy, groupsRef: groupBy })
      }

      // Grouping
      if (groupBy?.length) {
        _items = groupData(_items, groupBy)
      }

      return {
        hasExactMatch: _extra?.hasExactMatch,
        items: _items.map((item, idx) => {
          if (!('isGroup' in item)) {
            item.path = String(idx)
            item.index = idx
          }

          return item
        }),
      }
    }
  }
}

/** Preserve the asynchronous API used by existing helper consumers. */
export async function buildListItems(payload: ListItemsPayload) {
  return useListItemsTransformer()(payload)
}
