import type { Required } from 'utility-types'

// Types
import type { IListItem } from '../types/list-item.type'
import type { IListProps } from '../types/list-props.type'
import type { IListEmitFncs } from '../types/list-emit-fncs.type'
import type { IListDragMeta } from '../types/list-drag-meta.type'
import type { IListItemToAdd } from '../types/list-item-to-add.type'
import type { ISearchInputExpose } from '../../Inputs/TextInput/types/search-input-expose.type'

// Functions
import { useListDragAndDrop } from '../composables/useListDragAndDrop'
import { getListItemKey } from '../functions/helpers'
import { listFetchData } from '../functions/list-fetch-data'
import { useListItemsTransformer } from '../functions/build-list-items'
import { listItemAdd, listItemSelect, shouldListPickFocusSearch } from '../functions/list-item-select'
import { listHandleAddSearch } from '../functions/list-handle-add-search'
import { isListItemSelected } from '../functions/helpers/is-list-item-selected'
import { getListDefaultSortBy } from '../functions/helpers/get-list-default-sort-by'

// Theme
import { listTheme } from '../list.theme'
import type { IListUi } from '../list.theme'

export const LIST_ID_KEY = Symbol('__listId')

type IConfig = {
  listProps?: IListProps

  /** The search `listProps.items` were loaded for, when the owner keeps them (see `IListCombobox`) */
  loadedSearch?: Ref<string | undefined>
  injectionKey?: string
}

function createStore(injectionKey?: string) {
  const injectionState = createInjectionState((payload?: IConfig) => {
    const { listProps } = payload ?? {}
    let transformRequest = 0
    let disposed = false
    let pendingTransformCommit: (() => void) | undefined
    const searchError = shallowRef<unknown>()
    // Every failed `loadData.fnc` call (first page, next page, refresh, remote search)
    const loadError = shallowRef<unknown>()
    const isTransforming = ref(false)
    onScopeDispose(() => {
      disposed = true
      transformRequest++
      pendingTransformCommit = undefined
    })

    // Store
    const { lastPointerDownType } = storeToRefs(useUIStore())

    // Seed the store with host defaults before the first search. Syncing raw
    // props first would build a second index when the merged options arrive.
    const mergedProps = computed(() => getComponentMergedProps('list', listProps ?? {}))

    function configRef<K extends keyof typeof mergedProps.value>(key: K) {
      const value = ref<IListProps[K]>()
      syncRefs(() => mergedProps.value[key], value)

      return value
    }

    const ui = configRef('ui')
    const modifiers = configRef('modifiers')
    const loadData = configRef('loadData')
    const sortingConfig = configRef('sortingConfig')
    const selectionConfig = configRef('selectionConfig')
    const searchConfig = configRef('searchConfig')
    const addConfig = configRef('addConfig')
    const groupBySource = ref<NonNullable<IListProps['groupBy']>>([])
    syncRefs(() => listProps?.groupBy ?? [], groupBySource)

    // Utils
    const { isLoading: isRequestLoading, fn, abortController } = useFn({
      source: { type: 'store', name: 'list' },
    })
    const refreshTrigger = ref(0)

    const isLoadingSource = computed(() => listProps?.loading === undefined ? false : listProps.loading)

    const itemKey = computed(() => listProps?.itemKey === undefined ? 'id' : listProps.itemKey)

    const itemLabel = computed(() => listProps?.itemLabel === undefined ? 'label' : listProps.itemLabel)

    const isLoading = computed(() => {
      return isRequestLoading.value || isLoadingSource.value || isTransforming.value
    })

    // Layout
    const listEl = ref<any>() // Instance of VirtualScroller (~ type is broken somehow...)
    const isMounted = ref(false)
    const containerEl = ref<HTMLDivElement>()
    const rowComponent = shallowRef(listProps?.rowComponent ?? 'div')

    const { focused: isFocusedWithin } = useFocusWithin(containerEl)

    // Accessibility: the scroller is the listbox, each row an option named by its index
    const listboxId = `${listProps?.listId ?? generateUUID()}-listbox`

    function getRowId(index: number) {
      return `${listboxId}-row-${index}`
    }

    // Styles: every part's classes, `ui` merged over the theme
    const classes = computed(() => {
      const theme = listTheme({
        dense: !!listProps?.dense,
        searchless: !searchConfig.value?.enabled,
      })
      const own = ui.value

      return Object.fromEntries(
        (Object.keys(listTheme.slots) as Array<keyof IListUi>).map(slot => {
          return [slot, theme[slot]({ class: own?.[slot] })]
        }),
      ) as Required<IListUi>
    })

    const isClearable = computed(() => listProps?.clearable === undefined ? false : listProps.clearable)

    const noFilter = computed(() => listProps?.noFilter === undefined ? false : listProps.noFilter)

    // Disabled rows: the keyboard, hover and selection pass over them like the row click does
    const disabledFnc = computed(() => listProps?.disabledFnc)

    function isItemDisabled(item?: IListItem | IGroupRow) {
      if (!item || 'isGroup' in item || '_isNew' in item) {
        return false
      }

      return !!disabledFnc.value?.(item)
    }

    // Search
    const hasExactMatch = ref(false)
    const searchEl = ref<ISearchInputExpose>()

    const search = initRef({
      propName: 'search',
      props: listProps,
      defaultValue: undefined,
    }) as Ref<string | undefined>

    // Inline configs often change identity on a parent render. Only changes
    // affecting the index should require normalizing every row again.
    const indexConfig = computed<IListProps['searchConfig']>(previous => {
      const current = pick(searchConfig.value, 'fuseOptions', 'highlight', 'normalizeFnc', 'fuseSearchToken')

      return isEqual(previous, current) ? previous : current
    })
    const fuseOptions = computed<IFuseOptions>(() => ({
      minMatchCharLength: 1,
      threshold: 0.4,
      isCaseSensitive: false,
      includeMatches: true,
      includeScore: true,
      useExtendedSearch: true,
      keys: [itemLabel.value],

      ...indexConfig.value?.fuseOptions,
    }))

    // Grouping
    const groupBy = computed<GroupItem<any>[]>(() => {
      return groupBySource.value.map(g => ({
        ...g,
        format: ({ ref }) => g.format?.(ref) || get(ref, g.field),
      }))
    })

    // Sorting
    const sortBy = computed<SortItem<any>[]>(() => {
      const configured = sortingConfig.value?.sortBy
      const effective = sortingConfig.value && !configured?.length
        ? getListDefaultSortBy(itemLabel.value)
        : configured ?? []

      return effective.map(s => ({
        ...s,
        format: ({ ref }) => s.format?.(ref) || get(ref, s.field),
      }))
    })

    // Adding
    const candidate = ref<IListItemToAdd>()

    const addedItems = initRef({
      propName: 'addedItems',
      props: listProps,
      defaultValue: [],
    }) as Ref<IListItemToAdd[]>

    const addedItemById = computed(() => {
      return addedItems.value.reduce((agg, item) => {
        agg[item.id] = item

        return agg
      }, {} as Record<string, IListItemToAdd>)
    })

    // Each list owns its candidate. The same scalar schema checks whether
    // the row can be offered and whether it can be selected.
    const addSchema = computed(() => addConfig.value?.enabled ? addConfig.value.validationSchema : undefined)
    const { validation } = useValidation({
      name: 'List',
      state: search,
      schema: computed(() => search.value ? addSchema.value : undefined),
      scope: `_listAdd_${injectionKey}`,
    })

    // A predicate can depend on live permissions or another input. Recheck
    // eligibility without rebuilding the search index or fetching again.
    const addMeta = computed(() => validation.getMeta())
    const preAddedItem = computed(() => candidate.value && !addMeta.value.errors.length ? candidate.value : undefined)

    // Items
    const items = ref(listProps?.items ?? []) as Ref<any[]>
    const itemsGrouped = ref() as Ref<Array<IListItem | IGroupRow>>

    const hiddenItems = computed(() => listProps?.hiddenItems)

    const itemByKey = computed(() => {
      const allItems = [...items.value, ...addedItems.value.map(item => item.ref)]

      return allItems.reduce((agg, item) => {
        const _itemKey = getListItemKey(item, itemKey.value)
        agg[_itemKey] = item

        return agg
      }, {} as Record<string, any>)
    })

    const isHiddenByItemKey = computed(() => {
      return hiddenItems.value?.reduce<Record<string, boolean>>((agg, item) => {
        const _itemKey = getListItemKey(item, itemKey.value)
        agg[_itemKey] = true

        return agg
      }, {} as Record<string, boolean>) ?? {}
    })

    const listItems = computed(() => {
      return [
        ...(preAddedItem.value ? [preAddedItem.value] : []),
        ...itemsGrouped.value ?? [],
      ]
    })

    // One loader at a time. Rows on screen keep their place and the search
    // field spins (the rows are refreshing); with no rows, or no visible
    // search, the loader takes the rows' place in the body.
    const loaderSlot = computed<'body' | 'search' | undefined>(() => {
      if (!isLoading.value) {
        return undefined
      }

      const isSearchVisible = !!searchConfig.value?.enabled && !searchConfig.value?.hidden

      return isSearchVisible && listItems.value.length ? 'search' : 'body'
    })

    function isTooShort(query?: string) {
      return (query ?? '').trim().length < (searchConfig.value?.minChars ?? 0)
    }
    const belowMinimum = computed(() => isTooShort(search.value))
    const searchesRemotely = computed(() => {
      const { fnc, onSearch } = loadData.value ?? {}

      return !!fnc && (onSearch === true || typeof onSearch === 'number')
    })

    // A synchronized remote search owns both the rows and their query until
    // the next response arrives. Short queries reset local filtering.
    const loadedSearch = payload?.loadedSearch ?? ref<string>()
    // Kept items of another search than the one the List starts with: they are loaded again
    const hasOutdatedItems = searchesRemotely.value && !!payload?.loadedSearch
      && (loadedSearch.value !== undefined || !!search.value)
      && (search.value ?? '') !== (loadedSearch.value ?? '')
    const needsInitialPage = hasOutdatedItems
      || (searchesRemotely.value && loadData.value?.immediate !== false && !items.value.length)
    loadedSearch.value = needsInitialPage ? undefined : search.value
    const filterSearch = computed(() => {
      if (belowMinimum.value) {
        return undefined
      }

      return searchConfig.value?.syncWithLoad && searchesRemotely.value ? loadedSearch.value : search.value
    })

    // Whether the rows are the matches of the search: filtered here, or loaded for it
    const isSearchApplied = computed(() => {
      return noFilter.value
        ? searchesRemotely.value && loadedSearch.value === search.value
        : filterSearch.value === search.value
    })

    const visibleItems = computed(() => {
      // Explicit refresh also covers non-reactive records edited by the host.
      void refreshTrigger.value

      return [...items.value, ...addedItems.value.map(item => item.ref)]
        .filter(item => !isHiddenByItemKey.value[getListItemKey(item, itemKey.value)])
    })
    // Count the filtered data before virtualization, excluding group headers and the proposed add row.
    const resultCount = computed(() => {
      if (
        !filterSearch.value?.trim() || loadData.value?.fnc || noFilter.value
        || isLoading.value || searchError.value !== undefined || !itemsGrouped.value
      ) {
        return
      }

      const shown = itemsGrouped.value.reduce((n, row) => 'isGroup' in row ? n : n + 1, 0)

      return { shown, total: visibleItems.value.length }
    })

    const transformListItems = useListItemsTransformer(() => ({
      items: visibleItems.value,
      fuseOptions: fuseOptions.value,
      searchConfig: indexConfig.value,
    }))

    function clearCandidate() {
      candidate.value = undefined
      hasExactMatch.value = false
    }

    let committedQuery: string | undefined

    function rebuildItems() {
      const request = ++transformRequest
      pendingTransformCommit = undefined
      const query = filterSearch.value
      searchError.value = undefined
      if (searchesRemotely.value && isTooShort(query)) {
        clearCandidate()
        itemsGrouped.value = []
        itemFocusedIdx.value = -1
        isTransforming.value = false

        return
      }
      let result: ReturnType<typeof transformListItems>
      try {
        result = transformListItems({
          items: searchConfig.value?.fnc ? [...visibleItems.value] : visibleItems.value,
          itemKey: itemKey.value,
          itemLabel: itemLabel.value,
          fuseOptions: fuseOptions.value,
          groupBy: groupBy.value,
          noFilter: noFilter.value,
          search: query,
          searchConfig: searchConfig.value,
          sortBy: sortBy.value,
          sortingConfig: sortingConfig.value,
          addedItemById: addedItemById.value,
        })
      } catch (error) {
        fail(error)

        return
      }

      function applyOwnedCommit(callback: () => void) {
        if (disposed || request !== transformRequest) {
          return
        }
        if (isMounted.value) {
          callback()
        } else {
          pendingTransformCommit = callback
        }
      }

      function fail(error: unknown) {
        if (disposed || request !== transformRequest) {
          return
        }
        if (!isMounted.value) {
          isTransforming.value = true
        }
        applyOwnedCommit(() => {
          clearCandidate()
          searchError.value = error
          isTransforming.value = false
        })
      }

      function commit(res: Awaited<typeof result>) {
        if (disposed || request !== transformRequest) {
          return
        }
        // A previous page may still be visible while the user is typing.
        // Never offer an addition using another query's exact-match result.
        if (query === search.value && (!searchesRemotely.value || loadedSearch.value === query)) {
          hasExactMatch.value = res.hasExactMatch
          listHandleAddSearch({
            preAddedItem: candidate,
            addConfig: addConfig.value,
            hasExactMatch: res.hasExactMatch,
            search: query,
            itemLabel: itemLabel.value,
          })
        }

        itemsGrouped.value = res.items
        isTransforming.value = false

        // A row index belongs to one result set. Keep keyboard navigation across pages of the same search.
        const newSearch = committedQuery !== query
        committedQuery = query
        const current = listItems.value[itemFocusedIdx.value]
        if (!newSearch && current && !('isGroup' in current) && !isItemDisabled(current)) {
          return
        }

        const focusFirst = searchConfig.value?.focusFirstOnSearch === 'always'
          || (searchConfig.value?.focusFirstOnSearch === 'when-focused' && isFocusedWithin.value)

        itemFocusedIdx.value = focusFirst
          ? listItems.value.findIndex(item => !('isGroup' in item) && !isItemDisabled(item))
          : -1

        if (newSearch && focusFirst) {
          listEl.value?.scrollToTop()
        }
      }

      if ('then' in result) {
        // Even with the same query, refreshed items can contain a new exact match.
        clearCandidate()
        isTransforming.value = true
        void result.then(res => {
          applyOwnedCommit(() => commit(res))
        }).catch(fail)
      } else {
        commit(result)
      }
    }

    // Selection
    const selection = initRef({
      propName: 'selection',
      props: listProps,
      defaultValue: undefined,
    }) as Ref<IListProps['selection']>

    function handleSelect(item?: IListItem | IListItemToAdd) {
      if (!item || isItemDisabled(item)) {
        return
      }

      const isNewItem = '_isNew' in item && !!item._isNew

      // A stale row may still receive a click during a search or schema change.
      if (isNewItem && (
        !addConfig.value?.enabled || item !== preAddedItem.value || item.label !== search.value
      )) {
        return
      }

      // Without selection, the "new item" row still adds the item
      if (!selectionConfig.value?.enabled) {
        if (isNewItem) {
          listItemAdd({
            item: item as IListItemToAdd,
            addedItems,
            addConfig: addConfig.value,
            emits: emits.value,
            itemKey: itemKey.value,
            itemLabel: itemLabel.value,
            searchInput: searchEl.value,
            validation,
          })
        }

        return
      }

      listItemSelect({
        selection,
        item,
        itemByKey: itemByKey.value,
        selectionConfig: selectionConfig.value,
        isSelected: isListItemSelected({
          item,
          selection: selection.value,
          itemKey: itemKey.value,
          emptyValue: selectionConfig.value?.emptyValue,
        }),
        itemKey: itemKey.value,
        itemLabel: itemLabel.value,
        addedItems,
        addConfig: addConfig.value,
        emits: emits.value,
        searchInput: searchEl.value,
        isAddedItem: !!addedItemById.value[item.id],
        clearable: isClearable.value,
        shouldFocusSearch: shouldListPickFocusSearch(lastPointerDownType.value, searchConfig.value),
        validation,
      })
    }

    // Data fetching
    const isFirstFetch = ref(true)
    const hasMore = ref(false)
    const isFetchMore = ref(false)
    const totalRows = ref(0)
    // Which load failed: the first page (load, refresh, remote search) or the next page
    const loadErrorKind = ref<'initial' | 'more'>('initial')

    function shouldSkipFetch(payload?: { isFetchMore?: boolean, force?: boolean }) {
      const shouldFetch = !payload?.isFetchMore || hasMore.value

      return !payload?.force && (isLoading.value || !shouldFetch)
    }

    async function fetchData(payload?: {
      isFetchMore?: boolean
      lastVisibleItem?: IListItem

      /**
       * Force will make sure the data will get fetched, even if we have ongoing loading
       * It will also cancel the previous request if any
       */
      force?: boolean
    }) {
      if (shouldSkipFetch(payload)) {
        return
      }

      abortController.value?.abort()

      return listFetchData({
        search: search.value,
        fn,
        loadData: loadData.value,
        lastVisibleRow: listItems.value.at(-1) as any,
        hasMore: hasMore.value,
        listItems: listItems.value,
        items: items.value,
        modifiers: modifiers.value,
        totalRows: totalRows.value,
        emits: emits.value,
        ...payload,
      })
    }

    async function fetchAndSetData(payload?: {
      isFetchMore?: boolean
      lastVisibleItem?: IListItem
      force?: boolean
    }) {
      const stalePage = payload?.isFetchMore && loadedSearch.value !== search.value
      const isStaleSearch = searchesRemotely.value && (belowMinimum.value || stalePage)

      // Clear a failure only once a request actually starts
      if (isStaleSearch || shouldSkipFetch(payload)) {
        return
      }
      isFetchMore.value = hasMore.value && !!payload?.isFetchMore
      const requestedSearch = search.value
      const isSuperseded = () => disposed || (searchesRemotely.value && requestedSearch !== search.value)
      let res: Awaited<ReturnType<typeof fetchData>>

      // A request starts: a retry shows the loader instead of the previous failure
      loadError.value = undefined

      try {
        res = await fetchData(payload)
      } catch (error) {
        // The failure is shown by the List (and emitted as `error:load`); the rows already loaded stay
        if (!isSuperseded()) {
          loadErrorKind.value = payload?.isFetchMore ? 'more' : 'initial'
          loadError.value = error ?? new Error('List load failed')
        }

        return
      }

      // Nothing was fetched (skipped or superseded request) ~ keep the current data
      if (!res || isSuperseded()) {
        return
      }

      loadedSearch.value = requestedSearch
      totalRows.value = res.totalRows ?? 0
      hasMore.value = res?.hasMore
      items.value = res.items ? [...res.items] : []
    }

    /** Repeats the load that failed: the next page when fetching more failed, else the first page */
    function retryLoad() {
      return fetchAndSetData({ isFetchMore: loadErrorKind.value === 'more', force: true })
    }

    const debouncedFetchAndSetData = useDebounceFn(fetchAndSetData, () => {
      const delay = loadData.value?.onSearch

      return typeof delay === 'number' ? delay : 0
    })
    onScopeDispose(() => {
      debouncedFetchAndSetData.cancel()
      abortController.value?.abort()
    })

    watch([search, belowMinimum], ([, tooShort]) => {
      // `rebuildItems` can run first and has then already set the candidate of a local search.
      if (tooShort || searchesRemotely.value) {
        clearCandidate()
      }
      debouncedFetchAndSetData.cancel()
      if (!searchesRemotely.value) {
        return
      }

      // Invalidate immediately, even during the next request's debounce.
      abortController.value?.abort()
      if (tooShort) {
        loadError.value = undefined
        loadedSearch.value = undefined
        hasMore.value = false

        return
      }

      // `fetchAndSetData` keeps its own failure in `loadError`
      void debouncedFetchAndSetData({ isFetchMore: false, force: true })
    })

    // Focusing
    const itemFocusedIdx = ref(-1)

    const itemFocused = computed(() => {
      if (itemFocusedIdx.value > -1) {
        return listItems.value[itemFocusedIdx.value] as IListItem
      }

      return undefined
    })

    // The highlighted option, for `aria-activedescendant` (a group header is never highlighted)
    const activeDescendantId = computed(() => {
      const item = itemFocused.value

      return item && !('isGroup' in item) ? getRowId(itemFocusedIdx.value) : undefined
    })

    // D'n'D
    const draggedItem = ref<IListItem>()
    const dragMeta = ref<IListDragMeta>({
      sourceEl: undefined,
      targetEl: undefined,
      target: undefined,
      placement: undefined,
      dropIndicatorCSS: undefined,
    })

    const isDragging = computed(() => !!draggedItem.value)

    // Emits
    const emits = ref<IListEmitFncs>({
      select: _item => {},
      unselect: _item => {},
      add: _item => {},
      remove: _item => {},
      itemClick: _row => {},
      groupClick: _row => {},
      itemMoved: (_item, _items) => {},
      fetchData: _payload => {},
    })

    const { createDraggable } = useListDragAndDrop({
      listEl,
      items,
      listItems,
      draggedItem,
      dragMeta,
      itemKey,
      onItemMoved: (item, items) => emits.value.itemMoved(item, items),
    })

    // Vue batches changes before rendering. Only remote loads need a debounce.
    watch(
      [
        items,
        addedItems,
        isHiddenByItemKey,
        refreshTrigger,
        itemKey,
        itemLabel,
        noFilter,
        fuseOptions,
        sortBy,
        groupBy,
        filterSearch,
        belowMinimum,
        () => addConfig.value?.enabled,
        searchesRemotely,
        searchConfig,
        sortingConfig,
      ],
      rebuildItems,
      { immediate: true },
    )
    onMounted(() => {
      isMounted.value = true
      pendingTransformCommit?.()
      pendingTransformCommit = undefined
    })

    const returnedData = {
      // Configs
      mergedProps,
      modifiers,
      loadData,
      sortingConfig,
      selectionConfig,
      addConfig,
      searchConfig,
      groupBySource,
      ui,
      classes,

      // Utils
      refreshTrigger,
      isLoadingSource,
      itemKey,
      itemLabel,
      isLoading,
      isTransforming,
      loaderSlot,
      abortController,
      isRequestLoading,
      handleRequestFn: fn,

      // Layout
      containerEl,
      listEl,
      isFocusedWithin,
      rowComponent,
      isMounted,
      isClearable,
      noFilter,
      isItemDisabled,
      listboxId,
      getRowId,

      // Search
      search,
      searchError,
      resultCount,
      isSearchApplied,
      searchesRemotely,
      loadError,
      loadErrorKind,
      belowMinimum,
      searchEl,
      hasExactMatch,
      fuseOptions,

      // Items
      items,
      hiddenItems,
      itemByKey,
      listItems,

      // Grouping
      groupBy,

      // Selection
      selection,
      handleSelect,

      // Adding
      preAddedItem,
      addedItems,
      addedItemById,
      addItemArk: {
        ...validation,
        getMeta: (path = 'search') => ({
          ...addMeta.value,
          path,
          isValidationVisible: !!search.value,
        }),
      },

      // Focus
      itemFocused,
      itemFocusedIdx,
      activeDescendantId,

      // Data fetching
      isFirstFetch,
      hasOutdatedItems,
      hasMore,
      isFetchMore,
      fetchData,
      fetchAndSetData,
      retryLoad,

      // D'n'D
      createDraggable,
      draggedItem,
      dragMeta,
      isDragging,

      // Emits
      emits,
    }

    return returnedData
  }, { injectionKey })

  return injectionState
}

export function useListStore(payload?: IConfig) {
  let injectionKey = payload?.injectionKey ?? injectLocal(LIST_ID_KEY, undefined)

  if (!injectionKey) {
    const uuid = generateUUID()
    provideLocal(LIST_ID_KEY, uuid)
    injectionKey = uuid
  }

  const [useProvideListStore, useConsumeListStore] = createStore(injectionKey)!

  return useConsumeListStore() ?? useProvideListStore(payload)
}
