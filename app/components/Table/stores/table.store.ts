// Types
import { announce } from '@ui-sdk/core'
import type { ITableProps } from '../types/table-props.type'
import type { ITableTotal } from '../types/table-total.type'
import type { ITableLayout } from '../types/table-layout.type'
import type { ITableSortItem } from '../types/table-sort-item.type'
import type { ITableCopyCell } from '../types/table-copy-cell.type'
import type { ITableStateColumn } from '../types/table-state-column.type'
import type { IQueryBuilderRow } from '../../QueryBuilder/types/query-builder-row-props.type'
import type { ITableEmitFncs } from '../types/table-emit-fncs.type'
import type { ITableExport } from '../types/table-export.type'

// Models
import type { TableColumn } from '../models/table-column.model'

// Functions
import { tableLayoutQuickFilters, tableQuickFilterFields } from '../functions/table-quick-filter-state'
import { tableNavigate } from '../functions/table-navigate'
import { tableTrackNavigation } from '../functions/table-track-navigation'
import { getListItemKey } from '../../List/functions/helpers'
import { extendColumns } from '../functions/table-extend-columns'
import {
  TABLE_DETAIL_EXPAND_ALL_LIMIT,
  TABLE_DETAIL_FIELD,
  tableDetailId,
  tableDetailLineOffsets,
  tableExpandAllKeys,
  tableNextExpandedKeys,
} from '../functions/table-detail-model'
import { tableMergeColumns } from '../functions/table-merge-columns'
import { getStateColumnData as getStateColumnDataDefault } from '../functions/get-state-column-data'
import { tableSerializeSelect } from '../functions/table-serialize-select'
import { tableTransformColumns } from '../functions/table-transform-columns'
import { tableBuildQueryParams } from '../functions/table-build-query-params'
import { tableSerializeFilters } from '../functions/table-serialize-filters'
import { tableSerializeSorting } from '../functions/table-serialize-sorting'
import { tableBuildFetchPayload } from '../functions/table-build-fetch-payload'
import { tableSerializePagination } from '../functions/table-serialize-pagination'
import { queryBuilderInitializeItems } from '../../QueryBuilder/functions/query-builder-initialize-items'

// Theme
import { getTableClasses } from '../table.theme'
import { TABLE_GROUP_ITEM, TABLE_GROUP_KEY_PREFIX, TABLE_GROUP_MORE_ITEM, TABLE_GROUP_MORE_KEY_PREFIX } from '../functions/table-group-line'
import { tableGroupLines } from '../functions/table-group-model'
import type { ITableGroupLine, ITableGroupLines } from '../functions/table-group-model'
import { tableServerGroupLines } from '../functions/table-group-server-model'
import { tableDefaultCollapsedGroups, tableGroupFilter, tableGroupSortPlan, tableMergeGroupSort, tableNormalizeGroupLevels, tableResolveGroupLevels } from '../functions/table-group-levels'
import { tableGroupId } from '../functions/table-group-key'
import { TABLE_GROUP_PAGE_SIZE, useTableServerGroups } from '../composables/useTableServerGroups'
import type { ITableServerGroups } from '../composables/useTableServerGroups'
import { tableParseGroupBy, tableSerializeGroupBy } from '../functions/table-group-codec'
import { tableGroupingLabel, tableResolveGrouping } from '../functions/table-groupings'
import type { ITableGroup, ITableGroupConfig, ITableGroupLevel, ITableGroupPathItem } from '../types/table-group.type'

// Composables
import { useTableCellEditing } from '../composables/useTableCellEditing'

// Components
import type HorizontalScroller from '../../Scroller/HorizontalScroller.vue'

type IConfig = {
  // The store handles rows of any type; `Table` types its slots and callbacks with the row type
  tableProps?: ITableProps<any>
  storageKey?: MaybeRefOrGetter<string | null>
  quickFilters?: Ref<readonly string[] | undefined>

  /** The `row-detail` slot is given: rows can open a detail panel */
  hasRowDetail?: boolean

  /** The Table's id (the detail panels' ids start with it) */
  tableId?: string
}

const [
  useProvideTableStore,
  useConsumeTableStore,
] = createInjectionState((config?: IConfig) => {
  const { tableProps, storageKey, hasRowDetail: _hasRowDetail = false, tableId = 'table' } = config ?? {}

  // Init
  // Internal identity is not a persistent storage key.
  const localId = useId()
  const _storageKey = ref(toValue(storageKey) ?? localId)

  function getStore() {
    return {
      // Row detail
      rowDetailConfig,
      hasRowDetail,
      expandedKeys,
      detailConfig,
      isDetailMulti,
      hasDetailToggle,
      isDetailRowTrigger,
      isAnyLoadedRowExpanded,
      detailCache,
      detailVersions,
      detailGeneration,
      detailLineOffsets,
      canExpandRow,
      isRowExpanded,
      getDetailId,
      detailOffsetBefore,
      getRowLabel,
      expandRow,
      expandAllRows,
      collapseAllRows,
      reloadRowDetail,
      dropRowDetails,

      // Grouping
      groupConfig,
      groupBy,
      collapsedGroups,
      groupLevels,
      isGrouped,
      groupLines,
      bodyItems,
      getItemGroup,
      getItemMore,
      isServerGrouped,
      loadMoreGroup,
      retryGroup,
      getRowPosition,
      navigableRows,
      getRowLineIndex,
      isGroupExpanded,
      toggleGroup,
      expandAllGroups,
      collapseAllGroups,
      getGroupCountText,
      getGroupSelection,
      getGroupLevelNames,
      groupTimeZone,
      selectGroup,

      // Grid semantics
      hasCustomRows,
      hasHeaderRow,
      hasRowActionsColumn,
      isEditable,
      hasTableRoles,
      isGrid,
      cellRole,
      columnIndexByField,
      gridColCount,
      hasTotalsRow,
      gridFirstRowIndex,
      gridRowCount,
      gridTotalsRowIndex,

      // Utils
      storageKey: _storageKey,
      stateRestored,
      displayTimeZone,
      tableName: _storageKey.value,
      isMetaLoading,
      isDataLoading,
      isSilentChange,
      isExporting,
      exportData,
      navigate,

      // State,
      state,
      defaultLayout,
      quickFilters,
      defaultQuickFilters,
      customData,

      // Layout
      tableEl,
      virtualScrollEl,
      headerEl,
      totalsEl,
      tableWidth,

      // Emits
      emits,

      // Configs
      modifiers,
      loadData,
      queryBuilderProps,
      columnSelectionDialogProps,
      columnSelectionDrawerProps,
      autofitConfig,
      features,
      paginationConfig,
      selectionConfig,
      splitRowsConfig,
      initialSchemaConfig,
      uiConfig,
      separator,
      rowClassFnc,
      rowStyleFnc,
      classes,

      // General
      rowKey,
      search,
      queryBuilder,
      emptyValue,
      allowComparatorsOfSameType,
      minimumColumnWidth,
      breakpoint,
      totals,

      // Rows
      rows,
      rowsColumnCount,
      rowsSplit,
      isCardView,
      rowsLimit,
      isInitialLoad,
      hasMore,
      isFetchMore,
      rowClickable,

      // Columns
      internalColumns,
      internalColumnsByField,
      propsColumns,
      apiColumns,
      visibleColumns,
      nonHelperColumns,

      // Pagination
      totalRows,
      isTotalUnknown,
      filtersSerialized,
      queryBuilderSerialized,
      currentPage,
      totalPages,
      skip,
      applyQuery,

      // Horizontal scroll syncing
      headerX,
      totalsX,
      contentX,
      scrollArrivedState,
      isContentVerticallyScrollable,

      // Relative column widths
      getColumnWidth,
      frozenOffsets,
      getFrozenStyle,

      // Selection
      selection,
      selectionByKey,
      selectionDraft,
      isRowSelected,
      selectRows,

      // Copying
      copyCell,

      // Editing
      rowEditConfig,
      selectedCell,
      cellEdit,
      cellEditMode,
      editingRow,
      isSavingRow,
      rowSaveError,
      cellEditValue,
      isCellEditModified,
      loadCellEditValue,
      resetCellEditValue,
      isEditingCell,
      getCellEdit,
      updateCellEditValue,
      isEditingRow,
      startRowEdit,
      finishCellEdit,
      startCellEdit,
      rebaseCellEdit,
      commitCell,
      hasTypedAhead,
      whenTypedAheadRead,
      pendingCell,
      hasPendingSaves,
      missingEditRow,
      blockedEdit,
      failedCellSaves,
      restoreCellDraft,
      discardCellDraft,
      getDraftRow,
      saveCellEditValue,
      cancelCellEdit,

      // Query
      queryParams,
      getFetchPayload,

      // Miscellaneous
      onDataFetchQueue,
      getFilterComponent,

      // Data fetching
      applyMetaData,
      fetchAndSetData,
      runOnDataFetchQueue,
    }
  }

  watch(() => toValue(storageKey), storageKey => {
    _storageKey.value = storageKey ?? localId
  })

  // Store
  const { uiState } = storeToRefs(useUIStore())

  // Utils
  // While the first `loadData` call is in flight: its answer may bring the columns and layouts
  const isMetaLoading = ref(!!tableProps?.loadData?.fnc)
  const isDataLoading = ref(false)

  // One zone for every cell: the server's while hydrating its text, then the browser's
  const displayTimeZone = useDisplayTimeZone()

  // Exporting
  const isExporting = ref(false)
  const exportData = ref<ITableExport[]>([])

  /**
   * By default, reacts to changes in the filter, query builder, search, etc.
   * This flag is used to prevent that temporarily, for example when we want
   * to "silently" set the filters without refetching the data.
   */
  const isSilentChange = refAutoReset(false, 200)

  // Data requests have their own abort controller, so superseding one never aborts the meta request
  const { fn: dataFn, abortController: dataAbortController } = useFn({
    source: { type: 'store', name: 'table' },
  })

  // The route the table is rendered on (frozen for a page that is being left)
  const tableRoute = useRoute()
  const router = useRouter()
  const navigationTracker = import.meta.client
    ? tableTrackNavigation(router, useNuxtApp().hooks)
    : undefined

  function canNavigate() {
    return !!modifiers.value?.useUrl
      && !!tableEl.value
      && tableRoute.path === router.currentRoute.value.path
  }

  /**
   * Navigates to a URL corresponding to the current state of the table
   */
  function navigate() {
    // When using URL, we navigate to the new URL
    if (!navigationTracker || !canNavigate()) {
      return
    }

    // Writing the URL while another navigation is in flight would cancel it,
    // so we wait for it to settle and check we are still on the table's route
    navigationTracker.waitForIdle().then(() => {
      if (!canNavigate()) {
        return
      }

      const { navigate = tableNavigate } = modifiers.value ?? {}

      navigate({
        columns: internalColumns.value,
        queryParams: queryParams.value,
        isInfiniteScroll: !paginationConfig.value?.enabled,
        customData: customData.value,
      })
    })
  }

  // Grouping models (declared here: the URL, a schema or the saved state set `groupBy` when the columns are set up)
  const groupConfig = ref<ITableGroupConfig | undefined>(tableProps?.groupConfig)
  const groupBy = ref<ITableGroupLevel[]>([])
  const collapsedGroups = ref<string[]>([])

  // SECTION State
  const defaultState = {
    columns: [] as ITableStateColumn[],
    quickFilters: undefined as string[] | undefined,
    layouts: [] as ITableLayout[],
    layoutDefault: undefined as ITableLayout | undefined,
    queryBuilder: [] as IQueryBuilderRow[],
    search: '',
    queryParams: '',

    /**
     * We sometimes need to save some custom data in table context to access it in
     * a component or similar.
     */
    customData: {} as IItem,
  }

  // Persisting waits while the saved state is set aside (see below)
  let isStateRestored = true

  const state = !toValue(storageKey)
    ? ref(defaultState)
    : useLocalStorage(_storageKey, defaultState, {
        eventFilter: invoke => isStateRestored ? invoke() : undefined,
      })

  // The saved state lives in the browser only, so the server renders the default
  // state. Hydration renders it too and the saved state replaces it once mounted
  // (a client-side navigation uses the saved state right away)
  const nuxtApp = useNuxtApp()
  const isHydratingServerHtml = import.meta.client
    && nuxtApp.isHydrating
    && !!nuxtApp.payload.serverRendered
  const savedState = isHydratingServerHtml && toRaw(state.value) !== defaultState
    ? state.value
    : undefined

  if (savedState) {
    isStateRestored = false
    state.value = structuredClone(defaultState)
  }

  // VueUse reuses its initial object for every missing key. Keep it pristine.
  if (toValue(storageKey)) {
    watch(state, snapshot => {
      if (toRaw(snapshot) === defaultState) {
        state.value = structuredClone(defaultState)
      }
    }, { immediate: true, flush: 'sync' })
  }

  // Set while the saved state is restored: the sort, filters and page it brings
  // back are no user change, so they neither reset the page nor fetch
  let isRestoringState = false

  const customData = computed({
    get() {
      return state.value.customData
    },
    set(val) {
      state.value.customData = val
    },
  })

  const syncStateColumns = useDebounceFn(() => {
    const { getStateColumnData = getStateColumnDataDefault } = modifiers.value ?? {}
    state.value.queryParams = queryParams.value.toString()

    if (!noState.value) {
      state.value.columns = nonHelperColumns.value.map(getStateColumnData)
    }

    if (useSavedSchema.value) {
      // A cleared root group must also survive reload, or the initial preset comes back.
      state.value.queryBuilder = queryBuilder.value
    }
  }, 50)

  // !SECTION

  // SECTION Layout
  const tableEl = ref<HTMLDivElement>()
  const virtualScrollEl = ref<any>()
  const headerEl = ref<ComponentExposed<typeof HorizontalScroller>>()
  const totalsEl = ref<ComponentExposed<typeof HorizontalScroller>>()

  // (0: not measured yet, as wide as it gets; a page first shown on a phone starts as narrow as it gets)
  const tableWidth = ref(useInitialMobile().value ? 1 : 0)
  // A breakpoint changes the entire row layout. Commit the measured width in
  // the next frame so that those changes cannot resize observed ancestors
  // during ResizeObserver delivery (particularly on owner remount in WebKit).
  const tableWidthTask = useRafTask<{ element: Element, width: number }>(measurement => {
    if (measurement.element === tableEl.value && measurement.element.isConnected) {
      tableWidth.value = measurement.width
    }
  })
  useResizeObserver(tableEl, ([entry]) => {
    if (entry) {
      tableWidthTask.schedule({ element: entry.target, width: entry.contentRect.width })
    }
  })
  // !SECTION

  // SECTION Emits
  const emits = ref<ITableEmitFncs>({
    rowClick: (_payload: { row: any, ev?: MouseEvent }) => {},
    columnResize: (_payload: { column: TableColumn<any>, columns: TableColumn<any>[], width: number }) => {},
    columnSelect: (_payload: { columns: TableColumn<any>[] }) => {},
  })
  // !SECTION

  // SECTION Configs
  const modifiers = ref<ITableProps['modifiers']>(tableProps?.modifiers)
  const uiConfig = ref<ITableProps['ui']>(tableProps?.ui)
  const separator = ref<ITableProps['separator']>(tableProps?.separator)
  const rowClassFnc = ref<ITableProps['rowClass']>(tableProps?.rowClass)
  const rowStyleFnc = ref<ITableProps['rowStyle']>(tableProps?.rowStyle)

  // Every part's classes, resolved once per table (not per row or cell)
  const classes = computed(() => getTableClasses(uiConfig.value, separator.value))
  const splitRowsConfig = ref<ITableProps['splitRows']>(tableProps?.splitRows ?? [])
  const loadData = ref<ITableProps['loadData']>(tableProps?.loadData)
  const queryBuilderProps = ref(tableProps?.queryBuilderProps) as Ref<ITableProps['queryBuilderProps']>
  const columnSelectionDialogProps = ref(tableProps?.columnSelectionDialogProps) as Ref<ITableProps['columnSelectionDialogProps']>
  const columnSelectionDrawerProps = ref(tableProps?.columnSelectionDrawerProps) as Ref<ITableProps['columnSelectionDrawerProps']>
  const autofitConfig = ref<ITableProps['autoFit']>(tableProps?.autoFit)
  const features = ref<ITableProps['features']>(tableProps?.features ?? [])
  // Query restoration and the page-size picker both write to this table's copy.
  const paginationConfig = ref<NonNullable<ITableProps['paginationConfig']>>(
    tableProps?.paginationConfig
      ? { ...tableProps.paginationConfig }
      : { pageSize: 10, options: [10, 25, 50, 100] },
  )
  // Seeded from the props: the column watcher below runs immediately and adds
  // the `_selectable` column only when selection is already enabled (server HTML)
  const selectionConfig = ref<ITableProps['selectionConfig']>(tableProps?.selectionConfig)
  // (also seeded: the `_expandable` column is there in the server HTML)
  const rowDetailConfig = ref<ITableProps['rowDetailConfig']>(tableProps?.rowDetailConfig)
  const hasRowDetail = ref(_hasRowDetail)
  const initialSchemaConfig = ref<ITableProps['initialSchemaConfig']>(tableProps?.initialSchemaConfig)
  const getFilterComponent = ref<ITableProps['getFilterComponent']>(tableProps?.getFilterComponent)

  // !SECTION

  // SECTION General
  const noState = ref(tableProps?.noState ?? false)
  const useSavedSchema = computed(() =>
    !noState.value && (modifiers.value?.autoSaveSchema ?? uiState.value.table?.autoSaveSchema),
  )
  const rowKey = ref<string>(tableProps?.rowKey ?? 'id')
  const search = ref(tableProps?.search ?? '')
  const queryBuilder = ref<IQueryBuilderRow[]>(tableProps?.queryBuilder ?? (useSavedSchema.value ? state.value.queryBuilder : undefined) ?? [])
  const emptyValue = ref<any>(tableProps?.emptyValue)
  const allowComparatorsOfSameType = ref(tableProps?.allowComparatorsOfSameType ?? false)
  const minimumColumnWidth = ref(tableProps?.minimumColumnWidth ?? 80)
  const breakpoint = ref(tableProps?.breakpoint ?? 0)
  const totals = ref<ITableTotal[]>()

  // Serialized filters that are used to check if the filters have changed
  const oldFiltersSerialized = ref<string>('')

  // General helper that triggers the sync of the state columns
  const columnWidths = computed(() => {
    return internalColumns.value.map(col => col.width).join(',')
  })
  // !SECTION

  // SECTION Rows
  const rows = ref<any[]>(tableProps?.rows ?? [])
  const totalRows = ref(tableProps?.rows?.length ?? 0)
  // The total the table set last: another one was set by the host (e.g. in `onFetch`), as a count of its own
  let ownTotal = totalRows.value
  const rowsLimit = ref(tableProps?.rowsLimit ?? 0)
  const hasMore = ref(false)
  const isFetchMore = ref(false)
  const rowClickable = ref(tableProps?.rowClickable ?? false)

  // When table is mounted, the query params watcher will trigger multiple times
  // because of column merging and possibly other things. For that reason,
  // we set the `isInitialLoad` flag to true at the start and trigger the first data fetch
  // manually (from `Table.vue`)
  // It stays true until that first fetch settles, so the table shows its loading
  // state instead of "No data" while the first rows are on their way
  const isInitialLoad = ref(true)

  // Unlike `isInitialLoad`, this only holds back the fetches that would run
  // before the first one ~ once it started, a query change may supersede it
  let hasFirstFetchStarted = false
  const isAwaitingFirstFetch = () => isInitialLoad.value && !hasFirstFetchStarted

  // Set while an exposed `applyQueryParams` sets its query: like the restored state, the page it
  // brings keeps its place, but unlike the restore, its query change fetches
  let isApplyingQuery = false

  // A query the table sets up (the first load, the restored saved state or an applied query) keeps its page
  const isSettingUpQuery = () => isAwaitingFirstFetch() || isRestoringState || isApplyingQuery

  /**
   * Sets a whole query at once (search, query builder, page size and page), so the watchers that move
   * a user's page on a search, filter or page size change leave the page it sets
   */
  function applyQuery(setQuery: () => void) {
    isApplyingQuery = true

    try {
      setQuery()
    } finally {
      // The watchers the query triggers run in the flush it queued
      nextTick(() => isApplyingQuery = false)
    }
  }

  const rowsColumnCount = computed(() => {
    const _tableWidth = tableWidth.value || Number.MAX_SAFE_INTEGER

    const sortedSplitRowsConfig = splitRowsConfig.value
      ?.toSorted((a, b) => b.breakpoint - a.breakpoint)

    const validBreakpoint = sortedSplitRowsConfig
      ?.find(item => _tableWidth >= item.breakpoint)
      ?.count

    return validBreakpoint ?? 1
  })

  const rowsSplit = computed(() => {
    if (rowsColumnCount.value === 1) {
      return rows.value
    }

    return rows.value.reduce((agg, row, idx) => {
      const idxInSplit = Math.floor(idx / rowsColumnCount.value)

      if (agg[idxInSplit] === undefined) {
        agg[idxInSplit] = []
      }

      agg[idxInSplit].push(row)

      return agg
    }, [] as Array<IItem[]>) as Array<IItem[]>
  })

  const isCardView = computed(() => {
    const _tableWidth = tableWidth.value || Number.MAX_SAFE_INTEGER

    return rowsColumnCount.value > 1 || _tableWidth < breakpoint.value
  })
  // !SECTION

  // SECTION Pagination
  const currentPage = ref(1)

  // Whether the rows are not counted: the response had no count and the last page came full, so there may be more. The
  // total is then the rows known so far
  const isTotalUnknown = ref(false)

  const totalPages = computed(() => {
    const pageSize = paginationConfig.value?.pageSize ?? 10

    // Uncounted rows offer the next page only
    if (isTotalUnknown.value) {
      return currentPage.value + 1
    }

    return Math.ceil(totalRows.value / pageSize)
  })

  const skip = computed(() => {
    const pageSize = paginationConfig.value?.pageSize ?? 10

    return (currentPage.value - 1) * pageSize
  })

  watch(currentPage, () => {
    onDataFetchQueue.value.push(() => {
      nextTick(() => {
        virtualScrollEl.value?.scrollToTop?.()
      })
    })
  })

  // A user's new page size keeps the first visible row. A restored state sets its
  // page size and its page together, and that page is already one of the new size
  watch(() => paginationConfig.value?.pageSize, (newPageSize, oldPageSize) => {
    if (!oldPageSize || isSettingUpQuery()) {
      return
    }

    if (newPageSize !== oldPageSize) {
      const _currentPage = currentPage.value || 1
      const currentSkip = (_currentPage - 1) * oldPageSize
      const newPageNumber = Math.floor(currentSkip / (newPageSize ?? 0)) + 1

      if (currentPage.value !== undefined) {
        currentPage.value = newPageNumber
      }
    }
  })

  // !SECTION

  // SECTION Columns
  // Columns
  const internalColumns = ref([]) as Ref<TableColumn<any>[]>

  // The grouping levels that apply (`groupBy` without unknown, repeated or extra levels); here, as the query needs them
  const groupLevels = computed(() => {
    if (!groupBy.value?.length) {
      return []
    }

    return tableNormalizeGroupLevels(groupBy.value, internalColumns.value, {
      maxLevels: groupConfig.value?.maxLevels,
    }).levels
  })

  const isGrouped = computed(() => groupLevels.value.length > 0)

  // Server mode (`groupConfig.mode: 'server'`): the groups come from `loadGroups`, a group's rows from `loadData`
  const isServerGroupMode = computed(() => {
    const config = groupConfig.value

    if (config?.mode !== 'server') {
      return false
    }

    if (!config.loadGroups || !loadData.value?.fnc) {
      if (import.meta.dev) {
        console.warn('[Table] groupConfig.mode \'server\' needs groupConfig.loadGroups and loadData.fnc: grouping locally')
      }

      return false
    }

    return true
  })

  const isServerGrouped = computed(() => isServerGroupMode.value && isGrouped.value)

  /** The fetch payload narrowed to a group (`path`): its filters join the column filters */
  function getGroupFetchPayload(path: ITableGroupPathItem[], pagination?: { skip: number, take: number }): IItem {
    const filters = tableGroupFilter({ path }, internalColumns.value, { timeZone: groupTimeZone.value }) ?? []

    if (path.length && !filters.length) {
      throw new Error(`[Table] The group ${tableGroupId(path)} has no toFilter: its rows cannot be loaded`)
    }

    // The group's filters reach the payload builder as a query builder group around the user's own conditions, so a
    // custom `buildFetchPayload` that compiles the query builder (`where`) narrows the request without knowing groups
    const root = queryBuilder.value[0]
    const hasRoot = !!root && 'isGroup' in root && root.children.length > 0
    const narrowedQueryBuilder: IQueryBuilderRow[] = filters.length
      ? [{
          id: '__group',
          path: '0',
          isGroup: true,
          condition: 'AND',
          children: [
            ...(hasRoot ? [root] : []),
            ...filters.map((filter, idx) => ({ id: `__group-${idx}`, path: `0.${idx + Number(hasRoot)}`, ...filter })),
          ],
        }]
      : queryBuilder.value

    const payload = getFetchPayload({
      queryBuilder: narrowedQueryBuilder,
      pagination: pagination ?? { skip: 0, take: groupPageSize() },
    }) as IItem

    // (a group's loads are no infinite-scroll continuation)
    delete payload.fetchMore

    if (payload.tableData) {
      payload.tableData = {
        ...payload.tableData,
        columnFilters: [...(payload.tableData.columnFilters ?? []), ...filters],
        groupFilters: filters,
      }
    }

    return { ...payload, group: { path, filters } }
  }

  const groupPageSize = () => groupConfig.value?.groupPageSize ?? TABLE_GROUP_PAGE_SIZE

  const serverGroups: ITableServerGroups<IItem> = useTableServerGroups<IItem>({
    loadGroups: (path, signal) => groupConfig.value!.loadGroups!(getGroupFetchPayload(path), { path, signal }),
    loadRows: async (path, { skip, take, signal }): Promise<{ rows: IItem[], count?: number }> => {
      const config = loadData.value!
      const res: any = await config.fnc!(getGroupFetchPayload(path, { skip, take }) as any, { signal, initial: false })
      const resModified: any = config.onFetch?.({ res, getStore: getStore as any }) ?? res
      const { payloadKey, countKey = 'count' } = config
      const count = get(resModified, countKey)

      return {
        rows: (payloadKey ? get(resModified, payloadKey) : resModified) ?? [],
        count: typeof count === 'number' ? count : undefined,
      }
    },
    pageSize: groupPageSize,
    keyOf: row => row[rowKey.value],
    onError: error => loadData.value?.onError?.(error, undefined, getStore as any),
  })

  const internalColumnsByField = computed(() => {
    return internalColumns.value.reduce((agg, col) => {
      agg[col.field] = col

      return agg
    }, {} as Record<string, TableColumn<any>>)
  })

  // We have 3 sources of columns - state, api and props
  const apiColumns = shallowRef<Partial<TableColumn<any>>[]>()
  const propsColumns = shallowRef<TableColumn<any>[]>(tableProps?.columns as TableColumn<any>[])

  // Server defaults take priority over a locally saved default.
  const defaultLayout = computed(() => state.value.layoutDefault ?? state.value.layouts?.find(item => item.isDefault))

  // Pins are presentation state. They must not change the data query or reset pagination.
  const quickFilters = config?.quickFilters ?? ref(tableProps?.quickFilters)
  const defaultQuickFilters = [...quickFilters.value ?? []]
  const persistPins = computed(() => !!toValue(storageKey) && useSavedSchema.value)

  // The state object is replaced on hydration and when the storage key changes.
  // The first response may also supply a default layout.
  watch([state, () => defaultLayout.value?.schema], ([snapshot, schema], previous) => {
    if (!features.value?.includes('quickFilters') && !quickFilters.value) {
      return
    }

    const saved = persistPins.value ? tableQuickFilterFields(snapshot.quickFilters) : undefined
    const replaced = previous[0] && snapshot !== previous[0]
    const fields = saved ?? tableLayoutQuickFilters(schema) ?? (replaced ? defaultQuickFilters : undefined)
    if (fields && !isEqual(fields, quickFilters.value ?? [])) {
      quickFilters.value = [...fields]
    }
  }, { immediate: true })

  watch(quickFilters, fields => {
    if (isStateRestored && persistPins.value && fields && !isEqual(fields, state.value.quickFilters)) {
      state.value.quickFilters = [...fields]
    }
  }, { deep: true })

  // Column initialization
  const columnsMerged = computedWithControl(
    () => [apiColumns.value, propsColumns.value],
    () => tableMergeColumns({
      isMetaLoading: isMetaLoading.value,
      propsColumns: propsColumns.value,
      apiColumns: apiColumns.value,
      stateColumns: state.value.columns,
      useState: useSavedSchema.value,
    }),
  )

  const visibleColumns = computed(() => {
    return internalColumns.value.filter(col => !col.hidden)
  })

  const nonHelperColumns = computed(() => {
    return internalColumns.value.filter(col => !col.isHelperCol)
  })

  watch(columnsMerged, columnsMerged => {
    // There is some extreme edge case where the modifiers are not set
    // This happens when you spam tables like crazy
    // I don't know if this is even possible to fix because it might be related
    // to `pinia dispose` or something like that... Probably using https://vueuse.org/shared/createInjectionState/
    // instead of pinia would fix this, but that requires refactor.
    if (!modifiers.value) {
      console.log('💀 Modifiers are not set', modifiers.value, tableProps?.modifiers)
      // location.reload()

      // return
    }

    // Merge columns from all the sources, remove duplicates
    let cols = columnsMerged

    const defaultSchema = modifiers.value?.defaultSchemaModifyFnc?.(defaultLayout.value?.schema ?? '')
      ?? (defaultLayout.value?.schema ?? '')

    // Transform columns
    const {
      columns: _columns,
      queryBuilder: qb,
      pagination,
      search: searchResult,
      groupBy: groupByResult,
      isSchemaUsed,
      isUrlUsed,
    } = tableTransformColumns({
      internalColumns: cols,
      modifiers: modifiers.value,
      defaultSchema,
      stateSchema: state.value.queryParams,
      urlSchema: useRequestURL().searchParams,
      initialSchemaConfig: initialSchemaConfig.value,

      // Schema should be used only in case we don't have anything in the state
      // or we don't use the `autoSaveSchema` feature
      shouldSchemaBeUsed: !useSavedSchema.value || !state.value?.columns?.length,
    })

    cols = _columns

    // Extend columns with grouping and selection
    cols = extendColumns(cols, {
      selectionConfig: selectionConfig.value,
      hasDetailToggle: hasRowDetail.value && rowDetailConfig.value?.toggle !== 'none',
    })

    // Set the extended columns
    internalColumns.value = cols

    // Set the query builder: the URL / schema, then the state, then the `queryBuilder` prop, then an empty root group
    const queryBuilderDefault = tableProps?.queryBuilder?.length ? tableProps.queryBuilder : queryBuilderInitializeItems()

    if (isSchemaUsed || isUrlUsed) {
      queryBuilder.value = qb.length ? qb : queryBuilderDefault
      // A source without a search keeps the current one (e.g. the parent's initial `v-model:search`)
      search.value = searchResult ?? search.value

      if (groupByResult) {
        groupBy.value = groupByResult
      }

      if (useSavedSchema.value) {
        state.value.queryBuilder = queryBuilder.value
      }
    } else {
      queryBuilder.value = useSavedSchema.value && state.value.queryBuilder?.length ? state.value.queryBuilder : queryBuilderDefault

      // The saved levels (a saved state without `group=` keeps the `v-model:group-by` levels)
      const stateParams = new URLSearchParams(state.value.queryParams ?? '')

      if (useSavedSchema.value && stateParams.has('group')) {
        groupBy.value = tableParseGroupBy(stateParams.get('group'))
      }
    }

    // Set the pagination
    if (pagination?.take || pagination?.skip) {
      const {
        take = paginationConfig.value.pageSize ?? 25,
        skip = 0,
      } = pagination ?? {}

      paginationConfig.value.pageSize = take
      currentPage.value = Math.ceil(skip / take) + 1
    }

    // Set the state columns once everything is set
    if (propsColumns.value && apiColumns.value) {
      syncStateColumns()
    }
  }, { immediate: true })

  // Selection or the detail toggle switched on or off after the columns were set (a playground preset, a toggle in
  // the app): add or drop their helper columns, keeping the other columns as they are
  watch(
    [() => !!selectionConfig.value?.enabled, () => hasRowDetail.value && rowDetailConfig.value?.toggle !== 'none'],
    ([, hasDetailToggle]) => {
      const cols = internalColumns.value.filter(col => col.field !== '_selectable' && col.field !== TABLE_DETAIL_FIELD)

      internalColumns.value = extendColumns(cols, { selectionConfig: selectionConfig.value, hasDetailToggle })
    },
  )

  // Resolves once the saved state set aside while hydrating is restored, so the
  // first request loads the saved state instead of the defaults
  const stateRestored = savedState
    ? new Promise<void>(resolve => onMounted(() => {
        isStateRestored = true
        isRestoringState = true
        state.value = savedState
        columnsMerged.trigger()
        // The watchers the restore triggers run in the flush it queued
        nextTick(() => isRestoringState = false)
        resolve()
      }))
    : undefined
  // !SECTION

  // SECTION Horizontal scroll syncing
  const virtualScrollElDom = computed(() => virtualScrollEl.value?.element as HTMLElement | undefined)

  const headerX = ref(0)
  const totalsX = ref(0)
  const {
    x: observedContentX,
    arrivedState: scrollArrivedState,
    measure: measureScroll,
  } = useScroll(virtualScrollElDom)
  const contentX = computed({
    get: () => observedContentX.value,
    set: (left: number) => {
      const element = virtualScrollElDom.value
      // Synchronizing X must not replay VueUse's cached Y during a two-axis
      // scroll; that would undo a simultaneous row jump or diagonal gesture.
      if (element && element.scrollLeft !== left) {
        element.scrollLeft = left
      }
    },
  })

  const isContentVerticallyScrollable = ref(false)
  // Relative column widths can resize the observed viewport. Deliver layout
  // work outside ResizeObserver and cancel it with the owning table scope.
  const viewportResizeTask = useRafTask<void>(() => {
    const element = virtualScrollElDom.value
    if (!element?.isConnected) {
      return
    }

    const { clientHeight, scrollHeight } = element

    isContentVerticallyScrollable.value = clientHeight < scrollHeight
    measureScroll()
    measureRelativeWidthBasis()
  })
  useResizeObserver(virtualScrollElDom, () => viewportResizeTask.schedule())

  watch([() => visibleColumns.value.map(column => column.width), () => rows.value.length], measureScroll, { flush: 'post' })

  syncRefs(headerX, [contentX, totalsX])
  syncRefs(contentX, [headerX, totalsX])
  syncRefs(totalsX, [headerX, contentX])
  // !SECTION

  // SECTION Relative column widths
  // Percentages share the visible body width left after helper columns and row
  // actions. Header, body and totals rows size to different things, so they all
  // use this one resolved px value rather than resolving `%` against themselves.
  const relativeWidthBasis = ref(0)

  function measureRelativeWidthBasis() {
    const scrollEl = virtualScrollElDom.value as HTMLElement | undefined

    if (!scrollEl) {
      return
    }

    const helperColsWidth = visibleColumns.value
      .filter(col => col.isHelperCol)
      .reduce((agg, col) => agg + Number(stringToFloat(col.width) || 0), 0)
    const rowActionsEl = tableEl.value?.querySelector<HTMLElement>('.row-actions-header')

    relativeWidthBasis.value = Math.max(0, scrollEl.clientWidth - helperColsWidth - (rowActionsEl?.offsetWidth ?? 0))
  }

  watch(visibleColumns, measureRelativeWidthBasis, { flush: 'post' })

  /**
   * The column width with percentages resolved to px (see `relativeWidthBasis`)
   */
  function getColumnWidth(column: TableColumn) {
    const { minWidth } = column

    // Checked before reading the basis: fixed widths then do not depend on it, so resizing
    // the table does not re-render (and re-format) every row
    if (!column.width.includes('%')) {
      if (!minWidth) {
        return column.width
      }

      return column.width.trim().endsWith('px')
        ? `${Math.max(Number.parseFloat(column.width), minWidth)}px`
        : `max(${column.width}, ${minWidth}px)`
    }

    const basis = relativeWidthBasis.value

    if (!basis) {
      return column.width
    }

    const width = column.width.replace(/(-?[\d.]+)%/g, (_, value) => `${(basis * Number(value)) / 100}px`)

    // (a column's minimum width holds against its share too)
    return minWidth ? `max(${width}, ${minWidth}px)` : width
  }
  // !SECTION

  // SECTION Frozen columns
  /**
   * Sticky `left` offset of every column up to (and including) the frozen one.
   * Derived from the current widths, so resizing, autofit or the selection column
   * appearing never leave stale offsets behind
   */
  const frozenOffsets = computed<Record<string, string>>(() => {
    const frozenIdx = visibleColumns.value.findIndex(col => col.frozen)

    if (frozenIdx === -1 || isCardView.value) {
      return {}
    }

    const widths: string[] = []

    return visibleColumns.value.slice(0, frozenIdx + 1).reduce((agg, col) => {
      agg[col.field] = widths.length ? `calc(${widths.join(' + ')})` : '0px'
      widths.push(getColumnWidth(col))

      return agg
    }, {} as Record<string, string>)
  })

  function getFrozenStyle(column: TableColumn) {
    const left = frozenOffsets.value[column.field]

    return left ? { left, position: 'sticky' as const, zIndex: 1 } : undefined
  }
  // !SECTION

  // SECTION Selection
  const selection = ref<ITableProps['selection']>(tableProps?.selection)

  const selectionByKey = computed(() => {
    const _selection = Array.isArray(selection.value)
      ? selection.value
      : [selection.value]

    return _selection.reduce((agg, selection) => {
      const key = selectionConfig.value?.selectionKey ?? rowKey.value
      const itemKey = getListItemKey(selection, key)
      agg[itemKey] = true

      return agg
    }, {} as Record<string, boolean>)
  })

  /**
   * A range of rows being selected over the checkboxes (a drag): the rows show `selected` until the range is applied
   * through `selectRows`. Keys are selection keys
   */
  const selectionDraft = shallowRef<{ keys: Set<string>, selected: boolean }>()

  /** Whether a row shows as selected, a running range included */
  function isRowSelected(row: IItem) {
    const config = selectionConfig.value
    const itemKey = String(getListItemKey(row, config?.selectionKey ?? rowKey.value))
    const draft = selectionDraft.value

    if (draft?.keys.has(itemKey) && !config?.disabled?.(row)) {
      return draft.selected
    }

    return !!selectionByKey.value[itemKey]
  }

  /**
   * Selects or deselects rows that can be selected, each through `onSelect` (which may refuse), and changes the
   * selection once
   */
  async function selectRows(rowsToSelect: IItem[], selected: boolean) {
    const config = selectionConfig.value

    if (!config?.enabled || !config.multi) {
      return
    }

    const key = config.selectionKey ?? rowKey.value
    const changed: IItem[] = []

    for (const row of rowsToSelect) {
      if (config.disabled?.(row) || !!selectionByKey.value[getListItemKey(row, key)] === selected) {
        continue
      }

      if (await config.onSelect?.({ row, selection, isSet: false }) === false) {
        continue
      }

      changed.push(row)
    }

    if (!changed.length) {
      return
    }

    const model: unknown[] = Array.isArray(selection.value)
      ? selection.value
      : isNil(selection.value) ? [] : [selection.value]

    // Compared as strings, like `selectionByKey` (a selection restored from the URL holds `'1'` for row `1`). The model
    // is read after the awaits: a row another action selected meanwhile is not added twice
    if (selected) {
      const modelKeys = new Set(model.map(item => String(getListItemKey(item, key))))
      const added = changed.filter(row => !modelKeys.has(String(getListItemKey(row, key))))

      if (added.length) {
        selection.value = [...model, ...added.map(row => config.emitKey ? getListItemKey(row, key) : row)]
      }
    } else {
      const changedKeys = new Set(changed.map(row => String(getListItemKey(row, key))))
      selection.value = model.filter(item => !changedKeys.has(String(getListItemKey(item, key))))
    }
  }
  // !SECTION

  // SECTION Copying
  // The hovered cell, which the table's single copy button moves to
  const copyCell = shallowRef<ITableCopyCell>()
  // !SECTION

  // SECTION Editing
  const rowEditConfig = ref<ITableProps['rowEdit']>(tableProps?.rowEdit)
  const selectedCell = ref<{ rowKey: unknown, field: string }>()
  const {
    cellEdit,
    cellEditMode,
    editingRow,
    isSavingRow,
    rowSaveError,
    cellEditValue,
    isCellEditModified,
    loadCellEditValue,
    resetCellEditValue,
    isEditingCell,
    getCellEdit,
    updateCellEditValue,
    isEditingRow,
    startRowEdit,
    finishCellEdit,
    startCellEdit,
    rebaseCellEdit,
    commitCell,
    hasTypedAhead,
    whenTypedAheadRead,
    pendingCell,
    hasPendingSaves,
    missingEditRow,
    blockedEdit,
    failedCellSaves,
    restoreCellDraft,
    discardCellDraft,
    getDraftRow,
    saveCellEditValue,
    cancelCellEdit,
  } = useTableCellEditing(rowEditConfig, { rows, rowKey, selectedCell, tableEl })

  // !SECTION

  // SECTION Query
  const sortingSerialized = computed(() => {
    const { serializeSorting = tableSerializeSorting } = modifiers.value ?? {}

    return serializeSorting({ columns: internalColumns.value, rowKey: rowKey.value })
  })

  const selectSerialized = computed(() => {
    const { serializeSelectedColumns = tableSerializeSelect } = modifiers.value ?? {}

    return serializeSelectedColumns({ columns: internalColumns.value })
  })

  const queryBuilderSerialized = computed(() => {
    const { serializeFilters = tableSerializeFilters } = modifiers.value ?? {}

    return serializeFilters(queryBuilder.value)
  })

  const filtersSerialized = computed(() => {
    const filters = internalColumns.value.flatMap(col => col.filterDbQuery)
    const { serializeFilters = tableSerializeFilters } = modifiers.value ?? {}

    return serializeFilters(filters)
  })

  const paginationSerialized = computed(() => {
    const { serializePagination = tableSerializePagination } = modifiers.value ?? {}

    return serializePagination({
      skip: skip.value,
      take: paginationConfig.value?.pageSize ?? 10,
    })
  })

  // The levels as `group=`; read lazily, as `groupLevels` (in the Grouping section) needs the columns
  const groupBySerialized = computed(() => tableSerializeGroupBy(groupLevels.value))

  const queryParams = computed(() => {
    return tableBuildQueryParams({
      select: selectSerialized.value,
      sorting: sortingSerialized.value,
      groupBy: groupBySerialized.value,
      filters: filtersSerialized.value,
      queryBuilder: queryBuilderSerialized.value,
      search: search.value,
      ...paginationSerialized.value,
    })
  })

  function getFetchPayload(
    payload?: Partial<Parameters<typeof tableBuildFetchPayload>[0]>,
  ) {
    const { buildFetchPayload = tableBuildFetchPayload } = modifiers.value ?? {}

    const currentFiltersSerialize = `${_storageKey.value}: ${filtersSerialized.value} ${queryBuilderSerialized.value}`
    const didFiltersChange = currentFiltersSerialize !== oldFiltersSerialized.value

    if (didFiltersChange) {
      oldFiltersSerialized.value = currentFiltersSerialize
    }

    const lastRow = rows.value[rows.value.length - 1] as IItem

    return buildFetchPayload({
      columns: internalColumns.value,
      queryBuilder: queryBuilder.value,
      search: search.value,
      queryParams: queryParams.value,
      didFiltersChange,
      // The groups' order first (levels whose grouping follows the field's order), then the column sort
      orderBy: tableMergeGroupSort(
        tableGroupSortPlan(tableResolveGroupLevels(groupLevels.value, internalColumns.value).levels).items,
        internalColumns.value.flatMap(col => col.sortDbQuery).filter(Boolean) as ITableSortItem[],
      ),
      getStore,
      pagination: {
        skip: isFetchMore.value ? rows.value.length : skip.value,
        take: paginationConfig.value?.pageSize ?? 10,
      },

      ...(isFetchMore.value && { fetchMore: { lastRow, hasMore: hasMore.value } }),
      ...payload,
    })
  }
  // !SECTION

  // SECTION Lifecycle
  /**
   * Once data are fetched, we might need to run some functions (like `fitColumns`)
   * This queue will hold those functions and run them consecutively after the data are fetched
   */
  const onDataFetchQueue = ref<Array<(...args: any[]) => any | Promise<any>>>([])

  async function runOnDataFetchQueue() {
    for await (const fnc of onDataFetchQueue.value) {
      await fnc()
    }

    // Reset the queue
    onDataFetchQueue.value = []
  }

  /**
   * When filter or query builder changes, we need to reset the pagination
   * (filters restored with the table's saved state keep the saved page)
   */
  watch([filtersSerialized, queryBuilderSerialized], () => {
    if (!isSettingUpQuery() && currentPage.value !== 1) {
      currentPage.value = 1
    }
  })

  /**
   * A new sort starts again from the first page (it kept the page: sorting on page 2 showed rows 6–10 of the new
   * order). A sort restored with the table's saved state keeps the saved page
   */
  watch(sortingSerialized, () => {
    if (!isSettingUpQuery() && currentPage.value > 1) {
      currentPage.value = 1
    }
  })

  /**
   * A new search starts again from the first page, too (searching on page 5 sent skip 40 and could show
   * an empty page although rows match). A search restored from the URL or the state keeps its page
   * NOTE: Synchronous, so the query changes once (a pre-flush reset fetched the old page first)
   */
  watch(search, () => {
    if (!isSettingUpQuery() && currentPage.value > 1) {
      currentPage.value = 1
    }
  }, { flush: 'sync' })

  // React to the query params changes
  watch(() => queryParams.value.toString(), () => {
    // We should only sync the state once we're sure every relevant part is loaded
    // We can assume that the meta is loaded if `apiColumns` is not `undefined`
    // and `propsColumns` is not `undefined`
    if (apiColumns.value && propsColumns.value) {
      syncStateColumns()

      // Load data with new query params (the restored saved state shows the rows the table has)
      if (!isSilentChange.value && !isRestoringState && !isApplyingMetaData) {
        fetchAndSetData()
      }
    }
  })

  watch(columnWidths, () => {
    if (apiColumns.value && propsColumns.value) {
      syncStateColumns()
    }
  })
  // !SECTION

  // SECTION Data fetching
  /**
   * Takes the columns, layouts and default layout the first `loadData` answer brings (the keys come from
   * `loadData`). An answer without them leaves the table's own columns
   */
  function applyMetaData(res?: IItem) {
    const {
      columnsKey = 'columns',
      layoutsKey = 'layouts',
      defaultLayoutKey = 'defaultLayout',
    } = loadData.value ?? {}

    state.value.layouts = get(res, layoutsKey) ?? state.value.layouts
    state.value.layoutDefault = get(res, defaultLayoutKey) ?? state.value.layoutDefault
    isMetaLoading.value = false
    // (set last: the columns merge with the default layout)
    apiColumns.value = get(res, columnsKey) ?? apiColumns.value ?? []
  }

  // Only the latest data request may write its result
  // (set while the first answer's metadata applies: its query change asks again from there, not from the watcher)
  let isApplyingMetaData = false
  let latestDataRequestId = 0

  /** Server mode: level 1 for the query asked now; a newer data request supersedes it */
  async function fetchServerGroups() {
    const requestId = ++latestDataRequestId

    isFetchMore.value = false

    const levels = tableResolveGroupLevels(groupLevels.value, internalColumns.value, {
      maxLevels: groupConfig.value?.maxLevels,
    }).levels.map(level => level.def)

    dataAbortController.value?.abort()
    isDataLoading.value = true

    try {
      await serverGroups.loadRoots(queryParams.value.toString(), levels)
    } finally {
      if (requestId === latestDataRequestId) {
        isDataLoading.value = false
        isInitialLoad.value = false
      }
    }
  }

  // The search and filters of the last response with a count
  let countedQuery: string | undefined

  /** Sets a page of a source that does not count its rows: a full page may have another one after it */
  function setUncountedRows(rowsFetched: IItem[], page: { skip: number, take: number }) {
    let rowsNew = rowsFetched

    // A source that ignores `skip` sends the same rows again
    if (isFetchMore.value) {
      const keys = new Set(rows.value.map(row => get(row, rowKey.value)))
      rowsNew = rowsFetched.filter(row => !keys.has(get(row, rowKey.value)))
    }

    rows.value = isFetchMore.value ? [...rows.value, ...rowsNew] : rowsFetched
    // More rows than asked for: the source does not page, these are all it has
    isTotalUnknown.value = rowsFetched.length === page.take && rowsNew.length > 0
    totalRows.value = page.skip + rowsNew.length
    hasMore.value = isTotalUnknown.value
  }

  async function fetchAndSetData(payload?: {
    isFetchMore?: boolean
    force?: boolean
  }) {
    const isInvalidFetchMore = payload?.isFetchMore && !hasMore.value
    const isOverLimit = rows.value.length >= rowsLimit.value
    const isInitial = isAwaitingFirstFetch() && !payload?.force

    // Fetching more rows waits for the request in flight (~ no double fetch while scrolling),
    // while a query change supersedes it, so the latest query wins
    const isFetchMoreWhileLoading = isDataLoading.value && payload?.isFetchMore

    if (isFetchMoreWhileLoading || isInvalidFetchMore || isInitial || !loadData.value?.fnc) {
      return
    }

    hasFirstFetchStarted = true

    // Grouped on the server (after the first answer brought the metadata): level 1 instead of a page of rows
    if (isServerGrouped.value && !isMetaLoading.value) {
      if (!payload?.isFetchMore) {
        await fetchServerGroups()
      }

      return
    }

    isFetchMore.value = hasMore.value && !!payload?.isFetchMore

    if (isOverLimit && isFetchMore.value) {
      return
    }

    // The first call (until an answer brought the metadata): its answer may bring the columns and layouts
    const initial = isMetaLoading.value && !isFetchMore.value
    // (the query it asked for: until the columns are merged, the query may read differently in between)
    const queryAsked = queryParams.value.toString()
    const fetchPayload = getFetchPayload()
    const pageAsked = { skip: isFetchMore.value ? rows.value.length : skip.value, take: paginationConfig.value?.pageSize ?? 10 }
    const requestId = ++latestDataRequestId
    const isLatestRequest = () => requestId === latestDataRequestId

    dataAbortController.value?.abort()

    isDataLoading.value = true
    let res: any

    try {
      res = await dataFn(
        createAbortController => loadData.value?.fnc?.(fetchPayload, { signal: createAbortController().signal, initial }),
        {
          onComplete: () => {
            if (isLatestRequest()) {
              isDataLoading.value = false
            }
          },
          onError: ({ error, response }) => {
            if (isLatestRequest()) {
              isDataLoading.value = false
              loadData.value?.onError?.(error, response, getStore)
            }
          },
        },
      )
    } catch (error) {
      // The failure of a superseded request (~ aborted) is no longer relevant
      if (!isLatestRequest()) {
        return
      }

      // A failed first call brings no metadata: the table goes on with its own columns
      if (initial) {
        applyMetaData()
      }

      isInitialLoad.value = false

      throw error
    }

    const resModified = loadData.value?.onFetch?.({ res, getStore }) ?? res
    const { payloadKey, countKey = 'count' } = loadData.value ?? {}

    // The first answer brings the metadata (also a superseded one: the request that superseded it was made before
    // the metadata). When applying it changes the query, or the answer has no rows, `loadData` is called once more
    if (initial && isMetaLoading.value) {
      // The query watcher leaves this call to us, so the first load can wait for it
      isApplyingMetaData = true
      applyMetaData(resModified)

      // The merged columns and the default layout apply in the next flush
      await nextTick()
      isApplyingMetaData = false

      if (!isLatestRequest()) {
        return
      }

      const hasRows = payloadKey ? !isNil(get(resModified, payloadKey)) : Array.isArray(resModified)

      // (grouped on the server, the second call asks level 1)
      if (queryParams.value.toString() !== queryAsked || !hasRows || isServerGrouped.value) {
        return fetchAndSetData({ force: true })
      }
    }

    // A newer request has started meanwhile, its result is the one to show
    if (!isLatestRequest()) {
      return
    }

    // Only the request whose result is shown ends the initial load ~ a superseded
    // one would reveal "No data" while the newer request is still running
    isInitialLoad.value = false

    const rowsFetched = payloadKey ? (get(resModified, payloadKey) ?? []) : resModified
    const countFetched = get(resModified, countKey)
    const hadNoRows = rows.value.length === 0

    const query = `${search.value} ${filtersSerialized.value} ${queryBuilderSerialized.value}`

    if (!isNil(countFetched) || totalRows.value !== ownTotal) {
      totalRows.value = countFetched ?? totalRows.value
      countedQuery = query
    }

    // (a source may count only the first page of a query)
    if (countedQuery === query) {
      isTotalUnknown.value = false
      rows.value = isFetchMore.value ? [...rows.value, ...rowsFetched] : rowsFetched
      hasMore.value = rows.value.length < totalRows.value
    } else {
      setUncountedRows(rowsFetched, pageAsked)
    }

    ownTotal = totalRows.value

    // Fewer rows than before (a narrower source, a deleted row): its page is gone, so it loads the last one there is
    if (paginationConfig.value?.enabled && !rowsFetched.length && totalPages.value && currentPage.value > totalPages.value) {
      currentPage.value = totalPages.value
    }

    if (!isFetchMore.value) {
      // Sync the X-axis scroll position
      // -> we may have changed the columns' definition (~ widths, fields, etc.)
      // If the current state of the table had no rows (= TableContent was not rendered),
      // while now having rows, the X-axis scroll position would be unsynced
      if (hadNoRows && rows.value.length > 0) {
        nextTick(() => {
          contentX.value = headerX.value
        })
      }

      onDataFetchQueue.value.push(navigate)
    }

    runOnDataFetchQueue()
  }
  // !SECTION

  // SECTION Row detail
  // As gentl-solid's `table-detail-state.ts`: the open keys (`v-model:expanded-keys`), the actions with the awaited
  // `onToggle` veto, `load`'s cache per row key and the open detail rows before each row (for `aria-rowindex`)
  const expandedKeys = ref<Array<string | number>>([])
  const detailConfig = computed(() => rowDetailConfig.value ?? {})
  const isDetailMulti = computed(() => detailConfig.value.multi !== false)
  const expandedSet = computed(() => new Set(expandedKeys.value.map(String)))

  const detailKeyOf = (row: IItem) => String(get(row, rowKey.value))
  const canExpandRow = (row: IItem) => hasRowDetail.value && (detailConfig.value.expandable?.(row) ?? true)

  /** The row's panel renders: its key is open and `expandable` allows the row */
  const isRowExpanded = (row: IItem) => hasRowDetail.value && expandedSet.value.has(detailKeyOf(row)) && canExpandRow(row)
  const hasDetailToggle = computed(() => hasRowDetail.value && detailConfig.value.toggle !== 'none')
  // A row click toggles (`trigger: 'row'`, not with `rowClickable` or `to`, which own the click; Table.vue knows `to`)
  const isDetailRowTrigger = computed(() => hasRowDetail.value && detailConfig.value.trigger === 'row' && !rowClickable.value)
  const getDetailId = (key: string | number) => tableDetailId(tableId, key)
  const isAnyLoadedRowExpanded = computed(() => hasRowDetail.value && rows.value.some(row => expandedSet.value.has(detailKeyOf(row))))

  /**
   * Before a panel that holds the focus closes: back to its toggle, else the row's selected cell, so the focus never
   * drops to the page
   */
  function returnDetailFocus(key: string) {
    const scrollEl = virtualScrollEl.value?.element as HTMLElement | undefined
    const escaped = CSS.escape(key)
    const panel = scrollEl?.querySelector<HTMLElement>(`[data-detail-key="${escaped}"]`)

    if (!panel?.contains(document.activeElement)) {
      return
    }

    const toggle = scrollEl?.querySelector<HTMLElement>(`[data-key="${escaped}"] [data-slot="detail-toggle"], [data-detail-for="${escaped}"]`)
    const cell = scrollEl?.querySelector<HTMLElement>(`.td[data-key="${escaped}"][data-editable]`)

    ;(toggle ?? cell)?.focus({ preventScroll: true })
  }

  // Keys whose `onToggle` answer is pending: their clicks are ignored until it arrives
  const pendingDetailKeys = new Set<string>()

  async function vetoDetail(row: IItem, open: boolean) {
    const onToggle = detailConfig.value.onToggle

    return !onToggle || (await onToggle({ row, key: get(row, rowKey.value), open })) !== false
  }

  /** Opens, closes or toggles (`open` left out) a row's detail, after the veto */
  async function expandRow(key: string | number, open?: boolean) {
    const id = String(key)

    if (!hasRowDetail.value || pendingDetailKeys.has(id)) {
      return
    }

    const next = open ?? !expandedSet.value.has(id)

    if (next === expandedSet.value.has(id)) {
      return
    }

    const row = rows.value.find(row => detailKeyOf(row) === id)

    if (next && (!row || !canExpandRow(row))) {
      return
    }

    if (row) {
      pendingDetailKeys.add(id)

      try {
        if (!(await vetoDetail(row, next))) {
          return
        }
      } finally {
        pendingDetailKeys.delete(id)
      }
    }

    if (!next) {
      returnDetailFocus(id)
    } else if (!isDetailMulti.value) {
      // The accordion closes the open row (no veto for it: the opened row's answer covers the change)
      expandedKeys.value.forEach(other => returnDetailFocus(String(other)))
    }

    // The row's own key: a toggle passes the key as text, a numeric key must stay a number
    const written = row ? get(row, rowKey.value) : key

    expandedKeys.value = [...tableNextExpandedKeys(expandedKeys.value, written, { open: next, multi: isDetailMulti.value })]
  }

  /** "Show all details": the first loaded expandable rows, after the veto */
  async function expandAllRows() {
    if (!hasRowDetail.value || !isDetailMulti.value) {
      return
    }

    const plan = tableExpandAllKeys(rows.value, {
      keyOf: row => get(row, rowKey.value),
      expandable: canExpandRow,
      open: expandedSet.value,
      limit: TABLE_DETAIL_EXPAND_ALL_LIMIT,
    })

    const answers = await Promise.all(plan.rows.map(row => vetoDetail(row, true)))
    const keys = plan.rows.filter((_, idx) => answers[idx]).map(row => get(row, rowKey.value))

    if (keys.length) {
      expandedKeys.value = keys.reduce<Array<string | number>>(
        (next, key) => [...tableNextExpandedKeys(next, key, { open: true, multi: true })],
        expandedKeys.value,
      )
    }

    if (plan.capped && import.meta.client) {
      announce($t('table.expandAllRowsCapped', { n: TABLE_DETAIL_EXPAND_ALL_LIMIT }))
    }
  }

  /** "Hide all details": the loaded rows after the veto (a refused one stays open), the others at once */
  async function collapseAllRows() {
    if (!hasRowDetail.value || !expandedKeys.value.length) {
      return
    }

    const open = rows.value.filter(row => expandedSet.value.has(detailKeyOf(row)))
    const answers = await Promise.all(open.map(row => vetoDetail(row, false)))
    const kept = new Set(open.filter((_, idx) => !answers[idx]).map(detailKeyOf))

    expandedSet.value.forEach(id => !kept.has(id) && returnDetailFocus(id))
    expandedKeys.value = expandedKeys.value.filter(key => kept.has(String(key)))
  }

  // `load`'s results by row key, with the row object they were loaded for. Bumped to load again: one key (`reload`)
  // or every key (`refetch`)
  const detailCache = new Map<string, { row: IItem, value: unknown }>()
  const detailVersions = ref<Record<string, number>>({})
  const detailGeneration = ref(0)

  function reloadRowDetail(key: string | number) {
    const id = String(key)

    detailCache.delete(id)
    detailVersions.value = { ...detailVersions.value, [id]: (detailVersions.value[id] ?? 0) + 1 }
  }

  function dropRowDetails() {
    if (!detailCache.size) {
      return
    }

    detailCache.clear()
    detailGeneration.value++
  }

  // The open detail rows before each row, while any loaded row is open in row view (for `aria-rowindex`)
  const detailLineOffsets = computed(() => {
    if (!hasRowDetail.value || isCardView.value || !expandedKeys.value.length) {
      return undefined
    }

    return tableDetailLineOffsets(bodyItems.value, isRowExpanded)
  })

  /** The open detail rows before row `index` (`0` while none is open) */
  const detailOffsetBefore = (index: number) => detailLineOffsets.value?.[index] ?? 0

  /** A row's accessible name: the first data column's text, else "Row n" */
  function getRowLabel(row: IItem, index: number) {
    const column = visibleColumns.value.find(col => !col.isHelperCol)
    const text = column ? String(column.valueGetter(row) ?? '') : ''

    return text || $t('table.rowNumber', { n: index + 1 })
  }
  // !SECTION

  // SECTION Grouping
  // The body's lines while grouped (`functions/table-group-model.ts`): group rows, then their child groups or rows.
  // Without levels the body is `rowsSplit` as before.
  const { currentLocaleCode: groupLocale } = useLocale()

  const groupTimeZone = computed(() => displayTimeZone.value ?? new Intl.DateTimeFormat().resolvedOptions().timeZone)

  // The groups shown so far (not reactive: only the watcher below adds to it)
  const seenGroupIds = new Set<string>()

  // In server mode an open group loads, so new groups start collapsed unless `defaultExpanded` says otherwise
  const groupDefaultExpanded = computed(() => groupConfig.value?.defaultExpanded ?? !isServerGroupMode.value)

  function isDefaultCollapsed(group: Pick<ITableGroup, 'id' | 'level'>) {
    const defaultExpanded = groupDefaultExpanded.value

    if (defaultExpanded === true || seenGroupIds.has(group.id)) {
      return false
    }

    return group.level > (defaultExpanded === false ? 0 : defaultExpanded)
  }

  const groupLines = computed<ITableGroupLines<IItem> | undefined>(() => {
    if (!isGrouped.value) {
      return undefined
    }

    if (isServerGrouped.value) {
      const loaded = serverGroups.tree.value

      // Level 1 still loading: no lines yet
      if (!loaded) {
        return { lines: [], lineOfRow: new Int32Array(), rowPosition: new Int32Array(), siblings: new Map(), groups: [], levels: [] }
      }

      return tableServerGroupLines(loaded.loaded, loaded.tree, {
        columns: internalColumns.value,
        timeZone: groupTimeZone.value,
        locale: groupLocale.value,
        emptyLabel: $t('table.groupEmpty'),
        collapsed: collapsedGroups.value,
        defaultCollapsed: group => isDefaultCollapsed(group),
        perLine: rowsColumnCount.value,
        maxLevels: groupConfig.value?.maxLevels,
        levels: loaded.levels,
      })
    }

    const isPaginated = !!paginationConfig.value?.enabled

    return tableGroupLines(rows.value, groupLevels.value, {
      columns: internalColumns.value,
      timeZone: groupTimeZone.value,
      locale: groupLocale.value,
      emptyLabel: $t('table.groupEmpty'),
      collapsed: collapsedGroups.value,
      // Groups not seen yet start as `defaultExpanded` says, in this same render (the watcher below then adds them to
      // `collapsedGroups`), so the server's HTML and the hydrated lines agree
      defaultCollapsed: group => isDefaultCollapsed(group),
      hasMore: !isPaginated && hasMore.value,
      page: isPaginated ? currentPage.value : undefined,
      perLine: rowsColumnCount.value,
      maxLevels: groupConfig.value?.maxLevels,
    })
  })

  /** What the scroller iterates: rows (or card chunks), with group rows while grouped */
  const bodyItems = computed<any[]>(() => {
    const lines = groupLines.value?.lines

    if (!lines) {
      return rowsSplit.value
    }

    return lines.map(line => {
      if (line.kind === 'row') {
        return line.row
      }

      if (line.kind === 'cards') {
        return line.rows
      }

      if (line.kind === 'more') {
        return { [rowKey.value]: `${TABLE_GROUP_MORE_KEY_PREFIX}${line.group.id}`, [TABLE_GROUP_MORE_ITEM]: line }
      }

      return { [rowKey.value]: `${TABLE_GROUP_KEY_PREFIX}${line.group.id}`, [TABLE_GROUP_ITEM]: line.group }
    })
  })

  /** Server mode: the `more` line a body item stands for (loading, Retry, Load more) */
  const getItemMore = (item: unknown) => {
    return item && !Array.isArray(item)
      ? (item as Record<string, Extract<ITableGroupLine, { kind: 'more' }>>)[TABLE_GROUP_MORE_ITEM]
      : undefined
  }

  /** Server mode: the next slice of a group's rows ("Load more") */
  function loadMoreGroup(group: ITableGroup) {
    serverGroups.loadMore(group)
  }

  /** Server mode: loads again what failed for a group */
  function retryGroup(group: ITableGroup) {
    serverGroups.retry(group)
  }

  // Server mode: the loaded rows are the rows (selection, stripes, navigation read them); the count is level 1's
  watch(() => serverGroups.tree.value, loaded => {
    if (!loaded || !isServerGrouped.value) {
      return
    }

    rows.value = loaded.loaded.rows
    totalRows.value = loaded.tree.roots.reduce((sum, result) => sum + (Number(result.count) || 0), 0)
    ownTotal = totalRows.value
    isTotalUnknown.value = false
    hasMore.value = false
  })

  // Leaving server mode (ungrouped, or local) drops what it loaded
  watch(isServerGrouped, isServer => {
    if (!isServer) {
      serverGroups.reset()
    }
  })

  // Server mode: the open groups load their child groups or rows (in the browser)
  watch(groupLines, result => {
    if (!import.meta.client || !isServerGrouped.value || !result) {
      return
    }

    const collapsed = new Set(collapsedGroups.value)

    serverGroups.ensure(result.lines.flatMap(line => line.kind === 'group'
      && !collapsed.has(line.group.id)
      && !isDefaultCollapsed(line.group)
      ? [line.group]
      : []))
  })

  /** The group a body item stands for, when it is a group row */
  const getItemGroup = (item: unknown): ITableGroup | undefined => {
    return item && !Array.isArray(item) ? (item as Record<string, ITableGroup>)[TABLE_GROUP_ITEM] : undefined
  }

  // Stripes and "Row n" follow the rows as shown, not as loaded
  const rowPositions = computed(() => {
    const result = groupLines.value

    if (!result) {
      return undefined
    }

    const positions = new Map<IItem, number>()

    rows.value.forEach((row, index) => positions.set(row, result.rowPosition[index]!))

    return positions
  })

  /** The rows in the order shown (cell navigation): the loaded rows, or while grouped those of open groups */
  const navigableRows = computed<IItem[]>(() => {
    const lines = groupLines.value?.lines

    if (!lines) {
      return rows.value
    }

    return lines.flatMap(line => line.kind === 'row' ? [line.row] : line.kind === 'cards' ? line.rows : [])
  })

  /** The body line that shows a row (`-1` inside a collapsed group), for scrolling to it */
  function getRowLineIndex(row: IItem) {
    const index = rows.value.indexOf(row)

    if (index < 0) {
      return -1
    }

    return groupLines.value ? groupLines.value.lineOfRow[index]! : Math.floor(index / rowsColumnCount.value)
  }

  /** A row's place among the rows shown (0-based); `fallback` while not grouped */
  const getRowPosition = (row: IItem, fallback: number) => rowPositions.value?.get(row) ?? fallback

  const isGroupExpanded = (group: Pick<ITableGroup, 'id'>) => !collapsedGroups.value.includes(group.id)

  /** Opens (`true`), collapses (`false`) or toggles (left out) a group */
  function toggleGroup(group: Pick<ITableGroup, 'id'> | string, expanded?: boolean) {
    const id = typeof group === 'string' ? group : group.id
    const isOpen = !collapsedGroups.value.includes(id)
    const open = expanded ?? !isOpen

    if (open === isOpen) {
      return
    }

    collapsedGroups.value = open
      ? collapsedGroups.value.filter(item => item !== id)
      : [...collapsedGroups.value, id]

    const found = groupLines.value?.groups.find(item => item.id === id)

    if (found) {
      announce(open
        ? $t('table.groupExpanded', { group: found.label })
        : $t('table.groupCollapsed', { group: found.label, count: found.count }))
    }
  }

  function expandAllGroups() {
    collapsedGroups.value = []
    announce($t('table.allGroupsExpanded'))
  }

  function collapseAllGroups() {
    const ids = groupLines.value?.groups.map(group => group.id) ?? []

    collapsedGroups.value = [...new Set([...collapsedGroups.value, ...ids])]
    announce($t('table.allGroupsCollapsed'))
  }

  /**
   * A level's names for the chips and the Group by menu: the column's label, the grouping's name (none for `value`)
   * and both together ("Started · year")
   */
  function getGroupLevelNames(level: Pick<ITableGroupLevel, 'field' | 'by'>) {
    const column = internalColumnsByField.value[level.field]
    const name = column?._label ?? level.field
    const by = level.by && level.by !== 'value' && column
      ? tableResolveGrouping(column, level.by)
      : undefined
    const byName = by
      ? tableGroupingLabel(by, (key, params) => $t(key, params ?? {}), groupLocale.value).toLocaleLowerCase(groupLocale.value)
      : undefined

    return { name, by: byName, full: byName ? `${name} · ${byName}` : name }
  }

  /** A group's selection over its loaded rows that can be selected (`'none'` without selection) */
  function getGroupSelection(group: ITableGroup): 'all' | 'some' | 'none' {
    const config = selectionConfig.value

    if (!config?.enabled) {
      return 'none'
    }

    const key = config.selectionKey ?? rowKey.value
    const selectable = group.rows.filter(row => !config.disabled?.(row))
    const selectedCount = selectable.filter(row => selectionByKey.value[getListItemKey(row, key)]).length

    if (!selectedCount) {
      return 'none'
    }

    return selectedCount === selectable.length ? 'all' : 'some'
  }

  /** Selects or deselects a group's loaded rows that can be selected (`selectRows`) */
  async function selectGroup(group: ITableGroup, selected: boolean) {
    await selectRows(group.rows, selected)
  }

  /** The count as the group row shows it ("Rows: 9", "Rows: 14+", "On this page: 9"), `continued` included */
  function getGroupCountText(group: ITableGroup) {
    let text = $t('table.groupRows', { count: group.count })

    if (group.partial) {
      text = $t('table.groupRowsPartial', { count: group.count })
    } else if (group.onPage) {
      text = $t('table.groupRowsOnPage', { count: group.count })
    }

    return group.continued ? `${text}, ${$t('table.groupContinued')}` : text
  }

  // New groups start as `defaultExpanded` says (the ids that start collapsed join `collapsedGroups`); a `groupBy`
  // change drops the ids that no longer exist
  let seenLevelsKey = ''

  watch(groupLines, result => {
    const groups = result?.groups ?? []
    const levelsKey = tableSerializeGroupBy(result?.levels)

    if (levelsKey !== seenLevelsKey) {
      seenLevelsKey = levelsKey
      seenGroupIds.clear()

      const ids = new Set(groups.map(group => group.id))
      const kept = collapsedGroups.value.filter(id => ids.has(id))

      if (kept.length !== collapsedGroups.value.length) {
        collapsedGroups.value = kept
      }
    }

    const collapsed = tableDefaultCollapsedGroups(groups, {
      seen: seenGroupIds,
      defaultExpanded: groupDefaultExpanded.value,
    })

    groups.forEach(group => seenGroupIds.add(group.id))

    if (collapsed.length) {
      collapsedGroups.value = [...new Set([...collapsedGroups.value, ...collapsed])]
    }
  }, { immediate: true })
  // !SECTION

  // SECTION Grid semantics (WAI-ARIA grid)
  // The Table sets these: a replaced `row` or `header` slot has no roles, so it opts out
  const hasCustomRows = ref(false)
  const hasHeaderRow = ref(true)
  const hasRowActionsColumn = ref(false)
  const isEditable = ref(false)

  // The row view is a `table`, or a `grid` when its cells can be edited or its rows selected
  // (as gentl-solid). The card view and replaced row markup have no table roles.
  const hasTableRoles = computed(() => !isCardView.value && !hasCustomRows.value)
  const isGrid = computed(() => hasTableRoles.value && (isEditable.value || !!selectionConfig.value?.enabled))
  const cellRole = computed(() => isGrid.value ? 'gridcell' : 'cell')

  // `aria-colindex` by field; the body renders only the columns in view
  const columnIndexByField = computed(() => {
    return new Map(visibleColumns.value.map((column, idx) => [column.field, idx + 1]))
  })

  const gridColCount = computed(() => {
    return visibleColumns.value.length + (hasRowActionsColumn.value ? 1 : 0)
  })

  const hasTotalsRow = computed(() => {
    return !!totals.value?.some(total => columnIndexByField.value.has(total.field))
  })

  // The `aria-rowindex` of the first loaded row; a page starts after the rows of earlier pages
  const gridFirstRowIndex = computed(() => {
    // Grouped, a page's lines do not follow the earlier pages' rows
    const offset = paginationConfig.value?.enabled && !isGrouped.value ? skip.value : 0

    return (hasHeaderRow.value ? 1 : 0) + offset + 1
  })

  // The totals row's index: after the rows and their open details
  const gridTotalsRowIndex = computed(() => {
    const lines = bodyItems.value.length
    const bodyRows = isGrouped.value
      ? lines
      : Math.max(totalRows.value, gridFirstRowIndex.value - 1 + rows.value.length - (hasHeaderRow.value ? 1 : 0))

    return (hasHeaderRow.value ? 1 : 0) + bodyRows + (detailLineOffsets.value?.[lines] ?? 0) + 1
  })

  // Unknown (-1) while a detail is open: the rows of other pages may open theirs
  const gridRowCount = computed(() => {
    if (detailLineOffsets.value) {
      return -1
    }

    // Grouped, only the loaded lines are known: other pages bring their own group rows
    if (isGrouped.value) {
      const isComplete = !hasMore.value && !paginationConfig.value?.enabled

      return isComplete ? (hasHeaderRow.value ? 1 : 0) + bodyItems.value.length + (hasTotalsRow.value ? 1 : 0) : -1
    }

    if (isTotalUnknown.value) {
      return -1
    }

    const bodyRows = Math.max(totalRows.value, gridFirstRowIndex.value - 1 + rows.value.length - (hasHeaderRow.value ? 1 : 0))

    return (hasHeaderRow.value ? 1 : 0) + bodyRows + (hasTotalsRow.value ? 1 : 0)
  })
  // !SECTION

  return {
    // Row detail
    rowDetailConfig,
    hasRowDetail,
    expandedKeys,
    detailConfig,
    isDetailMulti,
    hasDetailToggle,
    isDetailRowTrigger,
    isAnyLoadedRowExpanded,
    detailCache,
    detailVersions,
    detailGeneration,
    detailLineOffsets,
    canExpandRow,
    isRowExpanded,
    getDetailId,
    detailOffsetBefore,
    getRowLabel,
    expandRow,
    expandAllRows,
    collapseAllRows,
    reloadRowDetail,
    dropRowDetails,

    // Grouping
    groupConfig,
    groupBy,
    collapsedGroups,
    groupLevels,
    isGrouped,
    groupLines,
    bodyItems,
    getItemGroup,
    getItemMore,
    isServerGrouped,
    loadMoreGroup,
    retryGroup,
    getRowPosition,
    navigableRows,
    getRowLineIndex,
    isGroupExpanded,
    toggleGroup,
    expandAllGroups,
    collapseAllGroups,
    getGroupCountText,
    getGroupSelection,
    getGroupLevelNames,
    groupTimeZone,
    selectGroup,

    // Grid semantics
    hasCustomRows,
    hasHeaderRow,
    hasRowActionsColumn,
    isEditable,
    hasTableRoles,
    isGrid,
    cellRole,
    columnIndexByField,
    gridColCount,
    hasTotalsRow,
    gridFirstRowIndex,
    gridRowCount,
    gridTotalsRowIndex,

    // Utils
    storageKey: _storageKey,
    stateRestored,
    displayTimeZone,
    tableName: _storageKey.value,
    isMetaLoading,
    isDataLoading,
    isSilentChange,
    isExporting,
    exportData,
    navigate,

    // State,
    state,
    defaultLayout,
    quickFilters,
    defaultQuickFilters,
    customData,

    // Layout
    tableEl,
    virtualScrollEl,
    headerEl,
    totalsEl,
    tableWidth,

    // Emits
    emits,

    // Configs
    modifiers,
    loadData,
    queryBuilderProps,
    columnSelectionDialogProps,
    columnSelectionDrawerProps,
    autofitConfig,
    features,
    paginationConfig,
    selectionConfig,
    splitRowsConfig,
    initialSchemaConfig,
    uiConfig,
    separator,
    rowClassFnc,
    rowStyleFnc,
    classes,

    // General
    rowKey,
    search,
    queryBuilder,
    emptyValue,
    allowComparatorsOfSameType,
    minimumColumnWidth,
    breakpoint,
    totals,

    // Rows
    rows,
    rowsColumnCount,
    rowsSplit,
    isCardView,
    rowsLimit,
    isInitialLoad,
    hasMore,
    isFetchMore,
    rowClickable,

    // Columns
    internalColumns,
    internalColumnsByField,
    propsColumns,
    apiColumns,
    visibleColumns,
    nonHelperColumns,

    // Pagination
    totalRows,
    isTotalUnknown,
    filtersSerialized,
    queryBuilderSerialized,
    currentPage,
    totalPages,
    skip,
    applyQuery,

    // Horizontal scroll syncing
    headerX,
    totalsX,
    contentX,
    scrollArrivedState,
    isContentVerticallyScrollable,

    // Relative column widths
    getColumnWidth,
    frozenOffsets,
    getFrozenStyle,

    // Selection
    selection,
    selectionByKey,
    selectionDraft,
    isRowSelected,
    selectRows,

    // Copying
    copyCell,

    // Editing
    rowEditConfig,
    selectedCell,
    cellEdit,
    cellEditMode,
    editingRow,
    isSavingRow,
    rowSaveError,
    cellEditValue,
    isCellEditModified,
    loadCellEditValue,
    resetCellEditValue,
    isEditingCell,
    getCellEdit,
    updateCellEditValue,
    isEditingRow,
    startRowEdit,
    finishCellEdit,
    startCellEdit,
    rebaseCellEdit,
    commitCell,
    hasTypedAhead,
    whenTypedAheadRead,
    pendingCell,
    hasPendingSaves,
    missingEditRow,
    blockedEdit,
    failedCellSaves,
    restoreCellDraft,
    discardCellDraft,
    getDraftRow,
    saveCellEditValue,
    cancelCellEdit,

    // Query
    queryParams,
    getFetchPayload,

    // Miscellaneous
    onDataFetchQueue,
    getFilterComponent,

    // Data fetching
    applyMetaData,
    fetchAndSetData,
    runOnDataFetchQueue,
  }
})

/**
 * The Table's store. A Table (called with its config) always provides its own, so a Table in another one's slot (a
 * row detail) does not take over the outer Table's store; its parts consume the nearest one
 */
export function useTableStore(payload?: IConfig) {
  if (payload) {
    return useProvideTableStore(payload)
  }

  return useConsumeTableStore() ?? useProvideTableStore()
}
