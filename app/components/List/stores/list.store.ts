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
import { listItemSelect } from '../functions/list-item-select'
import { listHandleAddSearch } from '../functions/list-handle-add-search'
import { isListItemSelected } from '../functions/helpers/is-list-item-selected'
import { getListDefaultSortBy } from '../functions/helpers/get-list-default-sort-by'

// Theme
import { listTheme } from '../list.theme'
import type { IListUi } from '../list.theme'

// Components
import type { Type } from 'arktype'

export const LIST_ID_KEY = Symbol('__listId')

type IConfig = {
  listProps?: IListProps
  injectionKey?: string
}

function createStore(injectionKey?: string) {
  const injectionState = createInjectionState((payload?: IConfig) => {
    const { listProps } = payload ?? {}
    const transformListItems = useListItemsTransformer()
    let transformRequest = 0
    let disposed = false
    let pendingTransformCommit: (() => void) | undefined
    const searchError = shallowRef<unknown>()
    const isTransforming = ref(false)
    onScopeDispose(() => {
      disposed = true
      transformRequest++
      pendingTransformCommit = undefined
    })

    // Store
    const { lastPointerDownType } = storeToRefs(useUIStore())

    // Configs
    // (the `ui` merged with the app config's, synced by the List)
    const ui = ref(listProps?.ui) as Ref<IListProps['ui']>
    const modifiers = ref(listProps?.modifiers) as Ref<IListProps['modifiers']>
    const loadData = ref(listProps?.loadData) as Ref<IListProps['loadData']>
    const sortingConfig = ref(listProps?.sortingConfig) as Ref<IListProps['sortingConfig']>
    const selectionConfig = ref(listProps?.selectionConfig) as Ref<IListProps['selectionConfig']>
    const searchConfig = ref(listProps?.searchConfig) as Ref<IListProps['searchConfig']>
    const groupBySource = ref(listProps?.groupBy ?? []) as Ref<NonNullable<IListProps['groupBy']>>
    const addConfig = ref(listProps?.addConfig) as Ref<IListProps['addConfig']>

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

    const fuseOptions = computed<IFuseOptions>(() => ({
      minMatchCharLength: 1,
      threshold: 0.4,
      isCaseSensitive: false,
      includeMatches: true,
      includeScore: true,
      useExtendedSearch: true,
      keys: [itemLabel.value],

      ...searchConfig.value?.fuseOptions,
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
    const preAddedItem = ref() as Ref<IListItemToAdd>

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

    // Add validation: only a list given a schema validates what is added, and only it loads ArkType (whose module is a
    // long task to evaluate; its caller already loaded it to build the schema)
    const schema = addConfig.value?.validationSchema as NonNullable<IListProps['addConfig']>['validationSchema'] as Type<any>
    const addSchema = shallowRef<Type<any>>()

    if (schema) {
      import('arktype').then(({ type }) => {
        addSchema.value = type({ search: schema })
      })
    }

    const { validation } = useArk({
      name: 'List',
      state: () => ({ search: search.value }),
      schema: addSchema,
      scope: '_listAdd',
    })

    // Items
    const items = ref(listProps?.items ?? []) as Ref<any[]>
    const itemsGrouped = ref() as Ref<Array<IListItem | IGroupRow>>
    const useWorker = computed(() => listProps?.useWorker ?? items.value.length > 5e3)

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

    watch(search, searchVal => {
      // Check if the search value is below the minimum number of characters
      const minChars = searchConfig.value?.minChars ?? 0
      const _searchVal = (searchVal ?? '')?.trim()

      if (_searchVal?.length < minChars) {
        return
      }

      // Debounce the search to fetch data
      if (typeof loadData.value?.onSearch === 'number') {
        debouncedFetchAndSetData({ isFetchMore: false, force: true })
      }

      // Immediately fetch data
      else if (loadData.value?.onSearch) {
        fetchAndSetData({ isFetchMore: false, force: true })
      }

      // Trigger reactivity for `items` to filter locally and trigger the adding functionality
      if (!searchConfig.value?.syncWithLoad) {
        items.value = [...items.value]
      }
    })

    function rebuildItems() {
      const request = transformRequest
      searchError.value = undefined
      const _items = [...items.value, ...addedItems.value.map(item => item.ref)]
        .filter(item => !isHiddenByItemKey.value[getListItemKey(item, itemKey.value)])

      let result: ReturnType<typeof transformListItems>
      try {
        result = transformListItems({
          items: _items,
          itemKey: itemKey.value,
          itemLabel: itemLabel.value,
          fuseOptions: fuseOptions.value,
          groupBy: groupBy.value,
          noFilter: noFilter.value,
          search: search.value,
          searchConfig: searchConfig.value,
          sortBy: sortBy.value,
          sortingConfig: sortingConfig.value,
          useWorker: useWorker.value,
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
          searchError.value = error
          isTransforming.value = false
        })
      }

      function commit(res: Awaited<typeof result>) {
        if (disposed || request !== transformRequest) {
          return
        }
        hasExactMatch.value = res.hasExactMatch

        listHandleAddSearch({
          preAddedItem, // This ref can/will be mutated
          addConfig: addConfig.value,
          hasExactMatch: hasExactMatch.value,
          search: search.value,
          itemLabel: itemLabel.value,
          validation,
        })

        itemsGrouped.value = res.items
        isTransforming.value = false

        // Prefocus first item non-group item if out of bounds or
        const isNothingFocused = itemFocusedIdx.value === -1
        const isOutOfBounds = itemFocusedIdx.value > listItems.value.length - 1
        const isGroupFocused = 'isGroup' in (listItems.value[itemFocusedIdx.value] ?? {})

        const shouldFocusFirstItem = searchConfig.value?.focusFirstOnSearch === 'always'
          || (searchConfig.value?.focusFirstOnSearch === 'when-focused' && isFocusedWithin.value)

        if (shouldFocusFirstItem && (isNothingFocused || isOutOfBounds || isGroupFocused)) {
          const firstSelectableIndex = listItems.value.findIndex(item => {
            return !('isGroup' in item) && !isItemDisabled(item)
          })
          itemFocusedIdx.value = firstSelectableIndex
        }
      }

      if ('then' in result) {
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
      if (!item || !selectionConfig.value?.enabled || isItemDisabled(item)) {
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
        }),
        itemKey: itemKey.value,
        itemLabel: itemLabel.value,
        addedItems,
        addConfig: addConfig.value,
        emits: emits.value,
        searchInput: searchEl.value,
        isAddedItem: !!addedItemById.value[item.id],
        clearable: isClearable.value,
        // A mouse pick returns the focus to the search, unless the consumer opted out of focusing it (a sidebar
        // navigation list must not grab the focus on every pick)
        shouldFocusSearch: lastPointerDownType.value === 'mouse'
          && searchConfig.value?.inputProps?.autofocus !== false,
        validation,
      })
    }

    // Data fetching
    const isFirstFetch = ref(true)
    const hasMore = ref(false)
    const isFetchMore = ref(false)
    const totalRows = ref(0)

    async function fetchData(payload?: {
      isFetchMore?: boolean
      lastVisibleItem?: IListItem

      /**
       * Force will make sure the data will get fetched, even if we have ongoing loading
       * It will also cancel the previous request if any
       */
      force?: boolean
    }) {
      const shouldFetch = !payload?.isFetchMore
        || (payload.isFetchMore && hasMore.value)

      if (!payload?.force && (isLoading.value || !shouldFetch)) {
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
      isFetchMore.value = hasMore.value && !!payload?.isFetchMore
      const res = await fetchData(payload)

      // Nothing was fetched (skipped or superseded request) ~ keep the current data
      if (!res) {
        return
      }

      totalRows.value = res.totalRows ?? 0
      hasMore.value = res?.hasMore
      items.value = res.items ? [...res.items] : []
    }

    const debouncedFetchAndSetData = useDebounceFn(
      fetchAndSetData,
      typeof loadData.value?.onSearch === 'number' ? loadData.value?.onSearch : 0,
    )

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

    const { start: scheduleTransform } = useTimeoutFn(rebuildItems, 10, { immediate: false })
    watch(
      [items, addedItems, isHiddenByItemKey, refreshTrigger, itemKey, itemLabel, noFilter, fuseOptions, sortBy, groupBy, search, searchConfig, sortingConfig],
      () => {
        transformRequest++
        pendingTransformCommit = undefined
        if (isMounted.value) {
          scheduleTransform()
        } else {
          rebuildItems()
        }
      },
      { immediate: true },
    )
    onMounted(() => {
      isMounted.value = true
      pendingTransformCommit?.()
      pendingTransformCommit = undefined
    })

    const returnedData = {
      // Configs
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
      addItemArk: validation,

      // Focus
      itemFocused,
      itemFocusedIdx,
      activeDescendantId,

      // Data fetching
      isFirstFetch,
      hasMore,
      isFetchMore,
      fetchData,
      fetchAndSetData,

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
