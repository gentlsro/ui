// Types
import type { IPivotProps } from '../types/pivot-props.type'
import type { IPivotState } from '../types/pivot-state.type'
import type { IPivotDataItem } from '../types/pivot-data-item.type'
import type { IPivotValueColumnItem, IPivotValueHeaderCell } from '../types/pivot-value-column-item.type'
import type { IPivotColumnTreeNode } from '../functions/pivot-column-collapse'
import type { IPivotTransformEstimate } from '../types/pivot-transform-estimate.type'
import type { IPivotEmitFncs } from '../types/pivot-emits.type'

// Functions
import { usePivotTransform } from '../composables/usePivotTransform'
import { pivotFetchData } from '../functions/pivot-fetch-data'
import { applyPivotEmptyRows } from '../functions/pivot-transform-data'
import {
  buildPivotPromotedRowLabelLevels,
  getPivotRowContextLevels,
  getPivotStickyIndices,
  isPivotRowVisible,
  togglePivotGroupCollapse,
} from '../functions/pivot-group-collapse'
import {
  buildVisiblePivotValueColumns,
  togglePivotColumnGroupCollapse,
} from '../functions/pivot-column-collapse'
import {
  getPivotFilterItems,
  getPivotItemsByMultiUsage,
  getPivotItemsBySingleUsage,
  resolvePivotValueFields,
  syncPivotMultiUsageIndices,
  syncPivotSingleUsageIndices,
} from '../functions/pivot-item-usage'
import {
  normalizePivotFilterSlotIndices,
  syncTableColumnFiltersToPivotItem,
} from '../functions/pivot-filter-usage'
import { hasPivotActiveDateFilter } from '../functions/pivot-filter-items'
import { createPivotValueLayout } from '../functions/pivot-resolve-value-item'
import { getPivotItemKey } from '../functions/pivot-grouping'
import { resolvePivotGroupKeyTypes } from '../functions/pivot-group-key-types'
import { isPivotDateDataType } from '../functions/pivot-group-key'

// Models
import { PivotItem } from '../models/pivot-item.model'
import type { TableColumn } from '../../Table/models/table-column.model'
import {
  PIVOT_DEFAULT_MEASURE_COLUMN_WIDTH,
  PIVOT_MEASURE_ROW_FIELD,
} from '../constants/pivot-measure-row.constant'
import { getPivotClasses } from '../pivot.theme'
import type { IPivotLabels } from '../constants/pivot-labels.constant'

export const PIVOT_ID_KEY = Symbol('__pivotId')

type IConfig<T extends IItem = IItem> = {
  props?: IPivotProps<T>
  initialData?: T[]
  initialCount?: number
  injectionKey?: string
}

function createStore<T extends IItem = IItem>(injectionKey?: string) {
  const injectionState = createInjectionState((payload?: IConfig<T>) => {
    const { props } = payload ?? {}
    const nuxtApp = useNuxtApp()
    // (a Pivot inside `<ClientOnly>` has no server rows to match, though it mounts while the page still hydrates)
    const isClientOnly = inject(Symbol.for('nuxt:client-only'), false)

    // Configs
    const loadData = ref(props?.loadData)
    const collapseConfig = ref(props?.collapseConfig) as Ref<IPivotProps<T>['collapseConfig']>
    const performance = ref(props?.performance) as Ref<IPivotProps<T>['performance']>
    const ui = ref(props?.ui)

    const modelConfig = initRef({
      propName: 'config',
      props,
      defaultValue: {},
    }) as Ref<IPivotProps<T>['config']>

    // A configuration the drawer shows live before Apply. The Pivot renders it; the `items` and `config` models keep
    // the applied one, so the app sees no in-between layouts and Cancel restores the applied one
    const preview = shallowRef<{ items: PivotItem<T>[], config: IPivotProps<T>['config'] }>()
    // Whether the latest preview was skipped because it would raise the performance warning (Apply still asks)
    const isPreviewPaused = shallowRef(false)

    // While a preview shows, writes from the Pivot itself (a row resize, a filter menu) read and change what it shows,
    // so they go to the preview: the models change only on Apply and never receive the draft. Cancel drops them with
    // the preview (a resized row keeps its width through `rowLayoutWidths`)
    const config = computed({
      get: () => preview.value ? preview.value.config : modelConfig.value,
      set: value => {
        if (preview.value) {
          preview.value = { ...preview.value, config: value }

          return
        }

        modelConfig.value = value
      },
    }) as Ref<IPivotProps<T>['config']>

    // Utils
    const { formatNumber } = useNumber()
    const { currentLocale, currentLocaleCode } = useLocale()
    // Dates group and format in one zone: the server's while hydrating its HTML, then the browser's
    const displayTimeZone = useDisplayTimeZone()
    const groupKeyTypes = resolvePivotGroupKeyTypes()
    const {
      transformPivotDataImmediate,
      continueTransform: continuePendingTransform,
      cancelTransform: cancelPendingTransform,
    } = usePivotTransform()

    const { isLoading: isRequestLoading, fn } = useFn({
      source: { type: 'store', name: 'pivot' },
    })

    const isLoadingSource = computed(() => props?.loading === undefined ? false : props.loading)

    const isLoading = computed(() => {
      return isRequestLoading.value || isLoadingSource.value || isTransforming.value
    })

    const isFirstFetch = ref(true)

    // Layout
    const pivotEl = ref<HTMLElement>()
    const rowHeaderEl = ref<HTMLElement>()
    const valueHeaderEl = ref<HTMLElement>()
    const rowsVirtualScrollEl = ref<{ element?: HTMLElement | null, rerender: (noEmit?: boolean, resetHeights?: boolean) => void }>()
    const valuesVirtualScrollEl = ref<{ element?: HTMLElement | null, rerender: (noEmit?: boolean, resetHeights?: boolean) => void }>()
    const rowsWrapperEl = ref<HTMLElement>()
    const isFirstRender = shallowRef(true)
    const isTransforming = ref(false)
    const performanceWarning = shallowRef<IPivotTransformEstimate>()
    // Whether a transform has committed its rows yet (the empty state needs one; a declined first transform has none)
    const hasTransformResult = shallowRef(false)
    const isConfigurationOpen = ref(false)
    // A focused collapse button that a toggle re-renders hands its focus to the button that replaces it
    const collapseBtnFocus = shallowRef<{ axis: 'row' | 'column', groupId: string }>()
    const transformError = shallowRef<Error>()
    const minimumColumnWidth = toRef(props ?? {}, 'minimumColumnWidth', 80)
    const hoveredIdx = ref<number | undefined>()
    const noFilters = computed(() => props?.noFilters ?? false)
    const rowClickable = computed(() => props?.rowClickable ?? false)
    const cellClickable = computed(() => props?.cellClickable ?? false)

    // Texts the Pivot generates itself, in the page language
    const labels = computed<IPivotLabels>(() => ({
      grandTotal: $t('pivot.grandTotal'),
      subtotal: label => $t('pivot.subtotal', { label }),
    }))

    // Every part's classes, resolved once per pivot (not per row or cell)
    const classes = computed(() => getPivotClasses(ui.value))

    const emits = ref<IPivotEmitFncs<T>>({
      rowClick: () => {},
      cellClick: () => {},
    })

    const title = computed(() => {
      if (typeof props?.title === 'function') {
        return props.title()
      }

      return props?.title ?? ''
    })

    const state = ref<IPivotState>({
      collapsedGroupIds: new Set<string>(),
      collapsedColumnGroupIds: new Set<string>(),
    })
    const rowLayoutWidths = ref<Record<string, string>>({})

    // Pivot config
    const sourceData = initRef({
      propName: 'data',
      props,
      defaultValue: payload?.initialData ?? [],
    }) as Ref<T[]>

    const modelItems = initRef({
      propName: 'items',
      props,
      defaultValue: [],
    }) as Ref<PivotItem<T>[]>

    const items = computed({
      get: () => preview.value ? preview.value.items : modelItems.value,
      set: value => {
        if (preview.value) {
          preview.value = { ...preview.value, items: value }

          return
        }

        modelItems.value = value
      },
    }) as Ref<PivotItem<T>[]>

    // The applied configuration, whatever the Pivot shows (the drawer starts its draft from it)
    const appliedItems = computed(() => modelItems.value)
    const appliedConfig = computed(() => modelConfig.value)

    const rows = computed({
      get() {
        return getPivotItemsBySingleUsage(items.value, 'row')
      },
      set(value) {
        syncPivotSingleUsageIndices({ items, ordered: value, role: 'row' })
      },
    })

    const columns = computed({
      get() {
        return getPivotItemsBySingleUsage(items.value, 'column')
      },
      set(value) {
        syncPivotSingleUsageIndices({ items, ordered: value, role: 'column' })
      },
    })

    const values = computed({
      get() {
        return getPivotItemsByMultiUsage(items.value, 'value')
      },
      set(value) {
        syncPivotMultiUsageIndices({ items, ordered: value, role: 'value' })
      },
    })

    const resolvedValueFields = computed(() => resolvePivotValueFields(items.value))
    const resolvedValueFieldsById = computed(() => new Map(
      resolvedValueFields.value.map(value => [value.measureId, value]),
    ))

    const filters = computed({
      get() {
        return getPivotFilterItems(items.value)
      },
      set(value) {
        syncPivotMultiUsageIndices({ items, ordered: value, role: 'filter' })
      },
    })

    const measureRowColumn = shallowRef(new PivotItem<T>({
      field: PIVOT_MEASURE_ROW_FIELD as ObjectKey<T>,
      label: '',
      width: config.value?.measureColumnWidth ?? PIVOT_DEFAULT_MEASURE_COLUMN_WIDTH,
      dataType: 'string',
      resizable: true,
    }))

    watch(
      () => config.value?.measureColumnWidth,
      measureColumnWidth => {
        const width = measureColumnWidth ?? PIVOT_DEFAULT_MEASURE_COLUMN_WIDTH
        measureRowColumn.value.width = width
        measureRowColumn.value.widthResolved = width
      },
      { immediate: true },
    )

    /**
     * The zone date groups start their days in and date filters read instants
     * in. Only a Pivot that groups or filters by a date depends on it, so only
     * that one recomputes when it changes after mount.
     */
    function getPivotDateTimeZone(candidateItems = items.value) {
      const hasDateGroup = [
        ...getPivotItemsBySingleUsage(candidateItems, 'row'),
        ...getPivotItemsBySingleUsage(candidateItems, 'column'),
      ].some(item => isPivotDateDataType(item.dataType, groupKeyTypes))

      return hasDateGroup || hasPivotActiveDateFilter(candidateItems, groupKeyTypes)
        ? displayTimeZone.value
        : undefined
    }

    function getPivotLayoutSignature(candidateItems = items.value) {
      const rowFields = getPivotItemsBySingleUsage(candidateItems, 'row')
      const columnFields = getPivotItemsBySingleUsage(candidateItems, 'column')

      return JSON.stringify({
        rows: rowFields.map(getPivotItemKey),
        columns: columnFields.map(getPivotItemKey),
        // Date group ids hold day starts in this zone, and date filters keep other rows in another
        // zone, so ids collapsed in one zone may match no group in the other
        timeZone: getPivotDateTimeZone(candidateItems),
      })
    }

    const pivotLayoutSignature = ref(getPivotLayoutSignature())

    const showMeasureColumn = computed(() => {
      return !!config.value?.valuesOnRows && values.value.length > 1
    })

    const displayRowFields = computed(() => {
      if (!showMeasureColumn.value) {
        return rows.value
      }

      return [...rows.value, measureRowColumn.value]
    })

    const displayRowFieldCount = computed(() => displayRowFields.value.length)

    function getRowLayoutWidth(row: PivotItem<T>) {
      return rowLayoutWidths.value[getPivotItemKey(row)] ?? row.widthResolved
    }

    function getRowFieldWidthPx(row: PivotItem<T>) {
      if (Number.isFinite(row._width) && row._width > 0) {
        return row._width
      }

      const resolved = Number.parseFloat(getRowLayoutWidth(row))

      return Number.isFinite(resolved) && resolved > 0 ? resolved : row.minWidth
    }

    const displayRowFieldsTotalWidthPx = computed(() => {
      return displayRowFields.value.reduce((sum, row) => sum + getRowFieldWidthPx(row), 0)
    })

    const resolvedLeftPanelWidth = computed(() => {
      if (config.value?.leftPanelWidth) {
        return config.value.leftPanelWidth
      }

      const totalWidth = displayRowFieldsTotalWidthPx.value

      return totalWidth > 0 ? `${totalWidth}px` : undefined
    })

    // Data (transform output is replaced wholesale, never mutated, so keep it out of deep reactivity)
    const data = shallowRef<IPivotDataItem<T>[]>([])
    const valueColumns = shallowRef<IPivotValueColumnItem<T>[]>([])
    const valueHeaderRows = shallowRef<IPivotValueHeaderCell[][]>([])
    const columnTree = shallowRef<IPivotColumnTreeNode[]>([])
    const columnGroupKeys = shallowRef<string[]>([])

    // Where each value lives in a row's value arrays; value cells are built from it for the rendered columns
    const valueLayout = computed(() => createPivotValueLayout({
      valueColumns: valueColumns.value,
      columnGroupKeys: columnGroupKeys.value,
      valueFields: resolvedValueFields.value,
    }))

    const layoutValueColumns = computed(() => valueColumns.value.map(column => {
      const valueField = resolvedValueFieldsById.value.get(column.measureId)

      if (!valueField) {
        return column
      }

      return {
        ...column,
        valueField: valueField.field,
        value: valueField.item ?? column.value,
        width: valueField.widthResolved,
      }
    }))

    const visibleValueLayout = computed(() => {
      return buildVisiblePivotValueColumns({
        columnFields: columns.value,
        valueFields: resolvedValueFields.value,
        tree: columnTree.value,
        collapsedColumnGroupIds: state.value.collapsedColumnGroupIds,
        allValueColumns: layoutValueColumns.value as IPivotValueColumnItem<T>[],
        valuesOnRows: config.value?.valuesOnRows,
        grandTotalLabel: labels.value.grandTotal,
      })
    })

    const visibleValueColumns = computed(() => visibleValueLayout.value.valueColumns)
    const visibleValueColumnsWidthPx = computed(() => {
      return visibleValueColumns.value.reduce((sum, column) => {
        return sum + (Number.parseFloat(column.width) || 0)
      }, 0)
    })
    const visibleValueHeaderRows = computed(() => visibleValueLayout.value.valueHeaderRows)

    const totalRows = shallowRef<number | undefined>(payload?.initialCount)

    const visibleData = computed(() => {
      const visible = data.value.filter(row => {
        return isPivotRowVisible(row, state.value.collapsedGroupIds, rows.value.length)
      })

      return applyPivotEmptyRows(visible, {
        useEmptyRow: config.value?.useEmptyRow,
        rowFieldCount: rows.value.length,
        collapsedGroupIds: state.value.collapsedGroupIds,
        rowFields: displayRowFields.value,
        includeMeasureColumn: showMeasureColumn.value,
      })
    })

    const visibleStickyIndices = computed(() => {
      return getPivotStickyIndices(visibleData.value, {
        collapsedGroupIds: state.value.collapsedGroupIds,
        rowFieldCount: rows.value.length,
      })
    })

    /** Group labels a stuck (pinned) row shows: the expanded groups the row sits inside of */
    function getRowContextLevels(row: IPivotDataItem<T>) {
      return getPivotRowContextLevels({
        row,
        collapsedGroupIds: state.value.collapsedGroupIds,
        rowFieldCount: rows.value.length,
      })
    }

    const promotedRowLabelLevelsById = computed(() => {
      return buildPivotPromotedRowLabelLevels({
        visibleRows: visibleData.value,
        collapsedGroupIds: state.value.collapsedGroupIds,
        rowFieldCount: rows.value.length,
      })
    })

    function updateConfig(partial: Partial<NonNullable<IPivotProps<T>['config']>>) {
      config.value = {
        ...config.value,
        ...partial,
      }
    }

    function toggleGroupCollapse(groupId: string) {
      state.value.collapsedGroupIds = togglePivotGroupCollapse(state.value.collapsedGroupIds, groupId)
    }

    function toggleColumnGroupCollapse(groupId: string) {
      state.value.collapsedColumnGroupIds = togglePivotColumnGroupCollapse(
        state.value.collapsedColumnGroupIds,
        groupId,
      )
    }

    function syncPivotItemFilters(item: PivotItem<T>, column: TableColumn<T>) {
      syncTableColumnFiltersToPivotItem(item, column)
      normalizePivotFilterSlotIndices(items.value)

      // Trigger the deep reactivity
      items.value = [...items.value]
    }

    function getPivotAggregationSignature(
      candidateItems: PivotItem<T>[],
    ) {
      return JSON.stringify({
        // Group order depends on the locale, so a language switch re-aggregates instead of reusing the cache
        locale: currentLocale.value.code,
        // Date groups and filters read days in this zone, so the switch to the browser zone after hydration recomputes
        timeZone: getPivotDateTimeZone(candidateItems),
        rows: getPivotItemsBySingleUsage(candidateItems, 'row').map(getPivotItemKey),
        columns: getPivotItemsBySingleUsage(candidateItems, 'column').map(getPivotItemKey),
        values: resolvePivotValueFields(candidateItems).map(value => ({
          id: value.measureId,
          field: String(value.field),
          summaryType: value.summaryType,
          summaryFormat: value.summaryFormat ? String(value.summaryFormat) : undefined,
        })),
        filters: candidateItems.flatMap(item => (item.usage.filter ?? []).map(filter => ({
          field: String(item.field),
          index: filter.index,
          comparator: filter.comparator,
          filterValue: filter.filterValue,
        }))),
      })
    }

    function getPivotProjectionSignature(
      candidateItems: PivotItem<T>[],
      candidateConfig: IPivotProps<T>['config'],
    ) {
      return JSON.stringify({
        // The transform labels its grand total columns; a new label re-projects the cached aggregation
        grandTotalLabel: labels.value.grandTotal,
        valuesOnRows: !!candidateConfig?.valuesOnRows,
        values: resolvePivotValueFields(candidateItems).map(value => ({
          id: value.measureId,
          label: value._label,
        })),
      })
    }

    const aggregationSignature = computed(() => getPivotAggregationSignature(items.value))
    const projectionSignature = computed(() => getPivotProjectionSignature(items.value, config.value))
    const sourceDataVersion = shallowRef(0)
    let recomputeGeneration = 0
    let lastCompletedTransformKey = ''
    // The transform key (source data version and layout) of the applied models that rendered, or whose performance
    // warning the user continued past: Cancel shows them again without asking only for this exact key, so new data
    // that arrived during a preview asks again. `undefined` while the applied models never rendered (declined)
    let renderedAppliedKey: string | undefined
    // Whether the latest transform restores the applied models (signature changes wait for it, see `recomputeIfStale`)
    let isRestoring = false
    // The transform of the current items in flight, with what `renderedAppliedKey` was before it. The other modes show
    // items of their own
    let currentTransform: { key: string, renderedAppliedKey?: string } | undefined
    // The owner's scope stopped and took the transform worker with it: nothing transforms any more
    let isDisposed = false

    tryOnScopeDispose(() => {
      isDisposed = true
      recomputeGeneration++
    })

    type IPreviewBase = {
      state: IPivotState
      isFirstRender: boolean
    }

    // The applied layout's collapsed groups when the first preview started, for Cancel to bring back. Kept until
    // a restore or Apply succeeds, so a preview started while a restore still runs returns to the same groups
    let previewBase: IPreviewBase | undefined

    function getAggregationKey(signature: string) {
      return `${sourceDataVersion.value}:${signature}`
    }

    function getTransformKey(aggregation: string, projection: string) {
      return `${getAggregationKey(aggregation)}:${projection}`
    }

    /**
     * `commit` writes the candidate to the models (Apply), `preview` only shows it and skips a result that would raise
     * the performance warning, `restore` shows the models again (Cancel) with the collapsed groups of `base` and without
     * asking, as they rendered before
     */
    async function runTransform(payload?: {
      candidateItems?: PivotItem<T>[]
      candidateConfig?: IPivotProps<T>['config']
      mode?: 'commit' | 'preview' | 'restore'
      base?: IPreviewBase
    }) {
      if (isDisposed) {
        return false
      }

      const mode = payload?.mode
      const base = mode === 'restore' ? payload?.base : undefined
      // A default transform shows the models unless a preview is on screen
      const rendersModel = mode === 'commit' || mode === 'restore' || (!mode && !preview.value)
      const candidateItems = payload?.candidateItems ?? items.value
      const candidateConfig = payload?.candidateConfig ?? config.value
      const candidateRows = getPivotItemsBySingleUsage(candidateItems, 'row')
      const candidateColumns = getPivotItemsBySingleUsage(candidateItems, 'column')
      const candidateValues = resolvePivotValueFields(candidateItems)
      const candidateAggregationSignature = getPivotAggregationSignature(candidateItems)
      const candidateProjectionSignature = getPivotProjectionSignature(candidateItems, candidateConfig)
      const transformKey = getTransformKey(
        candidateAggregationSignature,
        candidateProjectionSignature,
      )
      const generation = ++recomputeGeneration
      const nextLayoutSignature = getPivotLayoutSignature(candidateItems)
      const hierarchyChanged = nextLayoutSignature !== pivotLayoutSignature.value
      // A restore brings back its own collapsed groups; a new hierarchy starts with none collapsed
      const keptState = base?.state ?? (hierarchyChanged ? undefined : state.value)
      const nextState: IPivotState = {
        collapsedGroupIds: new Set<string>(keptState?.collapsedGroupIds),
        collapsedColumnGroupIds: new Set<string>(keptState?.collapsedColumnGroupIds),
      }
      // (as a first render, a restore would replace the groups it brings back with the initial ones)
      const nextIsFirstRender = shallowRef(!base && (hierarchyChanged || isFirstRender.value))

      // A restore of the applied models as they rendered goes on without asking; one with new data asks
      const isRestoreApproved = mode === 'restore' && transformKey === renderedAppliedKey
      let isRestoreAsked = false

      isRestoring = mode === 'restore'
      currentTransform = mode ? undefined : { key: transformKey, renderedAppliedKey }
      isTransforming.value = true
      performanceWarning.value = undefined
      transformError.value = undefined

      try {
        const operation = transformPivotDataImmediate({
          data: sourceData.value,
          rows: candidateRows,
          columns: candidateColumns,
          values: candidateValues,
          items: candidateItems,
          collapseConfig: collapseConfig.value,
          state: nextState,
          isFirstRender: nextIsFirstRender,
          locale: currentLocale.value.code,
          grandTotalLabel: labels.value.grandTotal,
          valuesOnRows: candidateConfig?.valuesOnRows,
          performance: performance.value,
          aggregationKey: getAggregationKey(candidateAggregationSignature),
          groupKeys: { ...groupKeyTypes, timeZone: getPivotDateTimeZone(candidateItems) },
          // SSR and its first client pass must commit the same rows. Later
          // changes and standalone CSR retain automatic worker selection.
          useWorker: import.meta.server || (nuxtApp.isHydrating && !isClientOnly) ? false : undefined,
          onPerformanceWarning: estimate => {
            if (generation !== recomputeGeneration) {
              return
            }

            // (after the transform starts waiting for the decision, which it does right after this call)
            if (mode === 'preview') {
              isPreviewPaused.value = true
              queueMicrotask(() => cancelPendingTransform('Pivot preview skipped.'))
            } else if (isRestoreApproved) {
              queueMicrotask(() => continuePendingTransform())
            } else {
              // The applied models wait for the user's decision (an Apply's candidate is not applied yet)
              if (!mode && rendersModel) {
                renderedAppliedKey = undefined
              }

              isRestoreAsked = mode === 'restore'

              performanceWarning.value = estimate
            }
          },
        })
        const result = operation instanceof Promise ? await operation : operation

        if (generation !== recomputeGeneration) {
          return false
        }

        if (mode === 'commit') {
          preview.value = undefined
          modelItems.value = candidateItems
          modelConfig.value = candidateConfig
        } else if (mode === 'preview') {
          preview.value = { items: candidateItems, config: candidateConfig }
        } else if (mode === 'restore') {
          preview.value = undefined
        }

        if (mode === 'commit' || mode === 'restore') {
          previewBase = undefined
        }

        if (rendersModel) {
          renderedAppliedKey = transformKey
        }

        pivotLayoutSignature.value = nextLayoutSignature
        state.value = nextState
        isFirstRender.value = base ? base.isFirstRender : nextIsFirstRender.value
        data.value = result.data
        valueColumns.value = result.valueColumns
        valueHeaderRows.value = result.valueHeaderRows
        columnTree.value = result.columnTree
        columnGroupKeys.value = result.columnGroupKeys
        performanceWarning.value = undefined
        hasTransformResult.value = true
        lastCompletedTransformKey = transformKey

        await nextTick()
        rowsVirtualScrollEl.value?.rerender()
        valuesVirtualScrollEl.value?.rerender()

        return true
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          // The user declined the warning of a restore with new data: the applied models show without rows
          if (isRestoreAsked && generation === recomputeGeneration) {
            showUnrenderedModels(base)
          }

          return false
        }

        if (generation === recomputeGeneration) {
          transformError.value = error instanceof Error ? error : new Error(String(error))
        }

        return false
      } finally {
        if (generation === recomputeGeneration) {
          isTransforming.value = false
          isRestoring = false
          currentTransform = undefined
        }
      }
    }

    function recomputeData() {
      return runTransform()
    }

    function recomputeIfStale() {
      if (getTransformKey(aggregationSignature.value, projectionSignature.value) !== lastCompletedTransformKey) {
        void recomputeData()
      } else if (currentTransform && currentTransform.key !== lastCompletedTransformKey) {
        // Changed back to what is shown: the result in flight, or its performance warning, is for the change before
        renderedAppliedKey = currentTransform.renderedAppliedKey
        performanceWarning.value = undefined
        stopTransform('Pivot transform was superseded.')
      }
    }

    /** Supersedes the transform in flight without starting another */
    function stopTransform(message: string) {
      recomputeGeneration++
      isRestoring = false
      currentTransform = undefined
      cancelPendingTransform(message)
      isTransforming.value = false
    }

    function previewConfiguration(payload: {
      items: PivotItem<T>[]
      config: IPivotProps<T>['config']
    }) {
      previewBase ??= {
        state: {
          collapsedGroupIds: new Set(state.value.collapsedGroupIds),
          collapsedColumnGroupIds: new Set(state.value.collapsedColumnGroupIds),
        },
        isFirstRender: isFirstRender.value,
      }
      isPreviewPaused.value = false

      return runTransform({
        candidateItems: payload.items,
        candidateConfig: payload.config,
        mode: 'preview',
      })
    }

    /**
     * The applied models never rendered (the user declined their performance warning): show them as they were, without
     * rows, instead of building the layout the user declined
     */
    function showUnrenderedModels(base?: IPreviewBase) {
      stopTransform('Pivot preview discarded.')
      preview.value = undefined
      previewBase = undefined
      pivotLayoutSignature.value = getPivotLayoutSignature(modelItems.value)
      state.value = base?.state ?? { collapsedGroupIds: new Set(), collapsedColumnGroupIds: new Set() }
      isFirstRender.value = base?.isFirstRender ?? true
      data.value = []
      valueColumns.value = []
      valueHeaderRows.value = []
      columnTree.value = []
      columnGroupKeys.value = []
      hasTransformResult.value = false
      performanceWarning.value = undefined
      // Settled as declined: only a new Apply or new data asks again
      renderedAppliedKey = undefined
      lastCompletedTransformKey = getTransformKey(
        getPivotAggregationSignature(modelItems.value),
        getPivotProjectionSignature(modelItems.value, modelConfig.value),
      )
    }

    // Back to the applied configuration (Cancel, closing the drawer, or a draft reset to it)
    async function discardPreview() {
      const base = previewBase

      isPreviewPaused.value = false

      if (isDisposed) {
        return false
      }

      // Nothing shown yet: supersede a preview still in flight
      if (!preview.value) {
        if (base) {
          previewBase = undefined
          stopTransform('Pivot preview discarded.')
        }

        return false
      }

      if (renderedAppliedKey === undefined) {
        showUnrenderedModels(base)

        return true
      }

      const restored = await runTransform({
        candidateItems: modelItems.value,
        candidateConfig: modelConfig.value,
        mode: 'restore',
        base,
      })

      // Data or Pivot writes that arrived while restoring waited for it
      if (restored) {
        recomputeIfStale()
      }

      return restored
    }

    async function applyConfiguration(payload: {
      items: PivotItem<T>[]
      config: IPivotProps<T>['config']
    }) {
      isPreviewPaused.value = false

      // The preview on screen is this configuration: only the models are left to write
      const key = getTransformKey(
        getPivotAggregationSignature(payload.items),
        getPivotProjectionSignature(payload.items, payload.config),
      )

      if (preview.value && key === lastCompletedTransformKey && !isTransforming.value) {
        preview.value = undefined
        previewBase = undefined
        renderedAppliedKey = key
        modelItems.value = payload.items
        modelConfig.value = payload.config

        return true
      }

      // (a declined performance warning returns to the drawer, where Cancel still restores the applied layout)
      return runTransform({
        candidateItems: payload.items,
        candidateConfig: payload.config,
        mode: 'commit',
      })
    }

    function continueTransform() {
      performanceWarning.value = undefined
      continuePendingTransform()
    }

    function cancelTransform() {
      performanceWarning.value = undefined
      cancelPendingTransform()
    }

    // Declining a confirmation leads to the configuration (already open when its Apply raised the confirmation)
    function returnToConfiguration() {
      cancelTransform()
      isConfigurationOpen.value = true
    }

    let fetchGeneration = 0

    async function fetchAndSetData() {
      const generation = ++fetchGeneration
      const res = await pivotFetchData({ getStore: () => returnedData })

      if (generation !== fetchGeneration) {
        return
      }

      sourceData.value = markRaw(res.items)
      totalRows.value = !isNil(res.totalRows)
        ? res.totalRows
        : isNil(totalRows.value) ? data.value.length : totalRows.value
    }

    watch(sourceData, () => sourceDataVersion.value++, { flush: 'sync' })

    watch([sourceDataVersion, aggregationSignature, projectionSignature], () => {
      // A restore under way shows the applied models next and checks again once it has
      if (!isRestoring) {
        recomputeIfStale()
      }
    })

    // A paused transform must render its warning so the user can continue it.
    function initialize() {
      let stopWarningWatch = () => {}
      const warning = new Promise<void>(resolve => {
        stopWarningWatch = watch(performanceWarning, value => {
          if (value) {
            resolve()
          }
        }, { flush: 'sync' })
      })

      return Promise.race([recomputeData(), warning])
        .finally(() => stopWarningWatch())
    }

    const initialization = initialize()

    const returnedData = {
      initialization,
      initialize,
      // Configs
      loadData,
      collapseConfig,
      performance,
      config,
      appliedConfig,
      ui,

      // Utils
      formatNumber,
      currentLocaleCode,
      displayTimeZone,
      groupKeyTypes,
      labels,
      isLoading,
      isFirstFetch,
      isTransforming,
      performanceWarning,
      hasTransformResult,
      isConfigurationOpen,
      isPreviewPaused,
      transformError,
      fn,

      // Layout
      pivotEl,
      rowHeaderEl,
      valueHeaderEl,
      rowsVirtualScrollEl,
      valuesVirtualScrollEl,
      rowsWrapperEl,
      minimumColumnWidth,
      state,
      rowLayoutWidths,
      getRowLayoutWidth,
      hoveredIdx,
      collapseBtnFocus,
      noFilters,
      rowClickable,
      cellClickable,
      classes,

      // Emits
      emits,
      title,

      // Data fetching
      fetchAndSetData,
      recomputeData,
      applyConfiguration,
      previewConfiguration,
      discardPreview,
      continueTransform,
      cancelTransform,
      returnToConfiguration,
      syncPivotItemFilters,
      toggleGroupCollapse,
      toggleColumnGroupCollapse,
      updateConfig,

      // Pivot config
      items,
      appliedItems,
      rows,
      displayRowFields,
      displayRowFieldCount,
      displayRowFieldsTotalWidthPx,
      resolvedLeftPanelWidth,
      showMeasureColumn,
      measureRowColumn: computed(() => measureRowColumn.value),
      columns,
      values,
      filters,

      // Data
      data,
      sourceData,
      visibleData,
      visibleStickyIndices,
      getRowContextLevels,
      promotedRowLabelLevelsById,
      valueColumns,
      visibleValueColumns,
      visibleValueColumnsWidthPx,
      valueLayout,
      valueHeaderRows,
      visibleValueHeaderRows,
      columnTree,
      totalRows,
    }

    return returnedData
  }, { injectionKey })

  return injectionState
}

export function usePivotStore<T extends IItem = IItem>(payload?: IConfig<T>) {
  let injectionKey = payload?.injectionKey ?? injectLocal(PIVOT_ID_KEY, undefined)

  if (!injectionKey) {
    const uuid = generateUUID()
    provideLocal(PIVOT_ID_KEY, uuid)
    injectionKey = uuid
  }

  const [useProvidePivotStore, useConsumePivotStore] = createStore<T>(injectionKey)!

  return useConsumePivotStore() ?? useProvidePivotStore(payload)
}
