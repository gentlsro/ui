import { get, isNil } from '#layers/utilities/shared/utils/object-path'

// Types
import type { IListItem } from '../types/list-item.type'
import type { IListProps } from '../types/list-props.type'
import type { UseFnPayload } from '#layers/utilities/app/types/use-fn-payload.type'

// Store
import type { useListStore } from '../stores/list.store'

export async function listFetchData(payload: {
  search?: string
  fn: (fnc: AsyncFunction<any>) => Promise<any>
  loadData: IListProps['loadData']
  lastVisibleRow?: IListItem
  isFetchMore?: boolean
  hasMore?: boolean
  listItems?: Array<IListItem | IGroupRow>
  items: IItem[]
  modifiers?: IListProps['modifiers']
  totalRows?: number
  emits?: IListEmitFncs
}) {
  const {
    search,
    loadData,
    items,
    listItems = [],
    fn,
    isFetchMore,
    hasMore,
    modifiers,
    totalRows = 0,
    emits,
  } = payload

  const { fnc, countKey, payloadKey } = loadData ?? {}
  const { onFetchData } = modifiers ?? {}

  if (!fnc) {
    return {
      hasMore: false,
      items,
    }
  }

  // Get last row
  const lastRow = listItems.toReversed().find(item => {
    if ('isGroup' in item) {
      return false
    }

    const isNew = ('_isNew' in item && item._isNew)
      || ('_isCreate' in item && item._isCreate)
      || ('_isNew' in item.ref && item.ref._isNew)
      || ('_isCreate' in item.ref && item.ref._isCreate)

    return !isNew
  })

  let signal: AbortSignal | undefined

  const res = await fn(async abortController => {
    const controller = abortController()
    signal = controller.signal

    return fnc({
      abortController: controller,
      search,
      options: {
        lastRow: lastRow as unknown as IListItem,
        hasMore,
        listItems,
        items,
        fetchMore: isFetchMore,
      },
    })
  }).catch(error => {
    // Network clients may reject instead of resolving when cancelled.
    if (!signal?.aborted) {
      throw error
    }
  })

  // NOTE: A superseded request may swallow its abort and still resolve; its
  // result must not replace what the newer request has set
  if (signal?.aborted) {
    return
  }

  const itemsFetched = payloadKey ? get(res, payloadKey) : res

  if (import.meta.dev && payloadKey && !isNil(res) && isNil(itemsFetched)) {
    console.warn(`[UI] List: \`loadData.payloadKey\` "${payloadKey}" was not found in the \`loadData.fnc\` response`, res)
  }

  // NOTE: A missing payload (no response, or a response not matching `payloadKey`)
  // degrades to an empty list instead of throwing
  let _items = itemsFetched ?? []
  let _count = _items.length
  const hasCount = countKey && !isNil(get(res, countKey))

  if (hasCount) {
    _count = get(res, countKey)
  } else if (totalRows && isFetchMore) {
    _count = totalRows
  }

  // NOTE: Fetching more and getting nothing back means there is nothing left,
  // whatever the count says ~ otherwise the list would keep asking for more
  const isExhausted = !!isFetchMore && !_items.length

  emits?.fetchData({
    itemsFetched: _items,
    hasMore: !isExhausted && _count > _items.length,
    isFetchMore,
    currentItems: items,
    totalRows: _count,
  })

  if (onFetchData) {
    return onFetchData({
      isFetchMore,
      items,
      itemsFetched: _items,
      count: _count,
      totalRows: _count,
      res,
    })
  }

  if (isFetchMore) {
    _items = [...items, ..._items]
  }

  return {
    hasMore: !isExhausted && _count > _items.length,
    items: _items,
    totalRows: _count,
  }
}
