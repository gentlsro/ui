// Types
import type { IPivotPerformanceConfig } from '../constants/pivot-performance.constant'
import type { IPivotProps } from '../types/pivot-props.type'
import type { IPivotState } from '../types/pivot-state.type'
import type { IPivotTransformResult } from '../types/pivot-transform-result.type'
import type { IPivotTransformEstimate } from '../types/pivot-transform-estimate.type'
import type {
  IPivotTransformWorkerRequest,
  IPivotTransformWorkerResponse,
} from '../types/pivot-transform-worker-message.type'
import type {
  IPivotPreparedAggregation,
  IPivotTransformValueField,
} from '../functions/pivot-transform-data-core'
import type { IPivotGroupKeyOptions } from '../functions/pivot-group-key'

// Functions
import {
  materializePivotTransformData,
  pivotTransformDataCore,
  preparePivotAggregationData,
  projectPivotPreparedAggregation,
  rehydratePivotTransformResult,
} from '../functions/pivot-transform-data-core'
import { getInitialCollapsedGroupIds } from '../functions/pivot-group-collapse'
import { getInitialCollapsedColumnGroupIds } from '../functions/pivot-column-collapse'
import { isPivotPerformanceOverBudget } from '../constants/pivot-performance.constant'
import { shouldUsePivotTransformWorker } from '../functions/pivot-transform-complexity'
import { serializePivotTransformWorkerPayload } from '../functions/pivot-transform-worker-payload'
import { pivotTransformData } from '../functions/pivot-transform-data'
import { applyPivotDataFilters } from '../functions/pivot-apply-data-filters'
import { resolvePivotGroupKeyTypes } from '../functions/pivot-group-key-types'

// Models
import type { PivotItem } from '../models/pivot-item.model'

import PivotTransformWorker from '../workers/pivot-transform.worker?worker'

export type IPivotTransformPayload<T extends IItem = IItem> = {
  data: T[]
  rows: PivotItem<T>[]
  columns: PivotItem<T>[]
  values: IPivotTransformValueField<T>[]
  items?: PivotItem<T>[]
  state: IPivotState
  collapseConfig: IPivotProps<T>['collapseConfig']
  isFirstRender?: Ref<boolean>
  locale?: string
  grandTotalLabel?: string
  valuesOnRows?: boolean
  useWorker?: boolean
  performance?: IPivotPerformanceConfig
  onPerformanceWarning?: (estimate: IPivotTransformEstimate) => void
  aggregationKey?: string
  /** Date and number types (default: the Utilities config) and the grouping zone */
  groupKeys?: IPivotGroupKeyOptions
}

type IActiveWorkerJob<T extends IItem = IItem> = {
  id: number
  resolve: (result: IPivotTransformResult<T>) => void
  reject: (error: Error) => void
  onPerformanceWarning?: (estimate: IPivotTransformEstimate) => void
}

type IMainThreadDecision = {
  resolve: () => void
  reject: (error: Error) => void
}

function createPivotAbortError(message = 'Pivot transform was superseded.') {
  return new DOMException(message, 'AbortError')
}

const PIVOT_WORKER_UNAVAILABLE_ERROR = 'PivotWorkerUnavailableError'

/** The worker could not be created or failed while loading, before it answered anything */
function createPivotWorkerUnavailableError(cause: unknown) {
  const error = new Error('Pivot transform worker is unavailable.', { cause })

  error.name = PIVOT_WORKER_UNAVAILABLE_ERROR

  return error
}

function hasErrorName(error: unknown, name: string) {
  return !!error
    && typeof error === 'object'
    && 'name' in error
    && error.name === name
}

/**
 * Errors the main thread recovers from by transforming itself: a payload the
 * worker cannot receive, or a worker that never started
 */
function isPivotWorkerFallbackError(error: unknown) {
  return hasErrorName(error, 'DataCloneError') || hasErrorName(error, PIVOT_WORKER_UNAVAILABLE_ERROR)
}

function applyPivotTransformState<T extends IItem>(
  payload: IPivotTransformPayload<T>,
  result: IPivotTransformResult<T>,
) {
  const {
    rows: rowFields,
    columns: columnFields,
    state,
    collapseConfig,
    isFirstRender = ref(true),
  } = payload

  if (isFirstRender.value && result.data.length > 0) {
    state.collapsedGroupIds = getInitialCollapsedGroupIds({
      data: result.data,
      expandedLevelOnInit: collapseConfig?.expandedLevelOnInit ?? 0,
      rowFieldCount: rowFields.length,
    })
    state.collapsedColumnGroupIds = getInitialCollapsedColumnGroupIds({
      tree: result.columnTree,
      expandedLevelOnInit: collapseConfig?.expandedLevelOnInit ?? 0,
      columnFieldCount: columnFields.length,
    })
    isFirstRender.value = false
  }
}

export function usePivotTransform() {
  let worker: Worker | undefined
  let workerData: IItem[] | undefined
  let hasWorkerResponded = false
  // Set once the worker fails to start, so later transforms stay on the main thread
  let isWorkerUnavailable = false
  let dataVersion = 0
  let jobSequence = 0
  let activeWorkerJob: IActiveWorkerJob | undefined
  let mainThreadDecision: IMainThreadDecision | undefined
  let mainThreadPrepared: {
    key: string
    sourceData: IItem[]
    prepared: unknown
  } | undefined

  function rejectActiveWorkerJob(error: Error) {
    activeWorkerJob?.reject(error)
    activeWorkerJob = undefined
  }

  function workerTerminate(
    error: Error = createPivotAbortError('Pivot transform worker was terminated.'),
  ) {
    rejectActiveWorkerJob(error)
    worker?.terminate()
    worker = undefined
    workerData = undefined
  }

  /**
   * Settles the active job without terminating the worker, so its source snapshot and aggregation cache survive.
   * The worker finishes the job it is running (its late messages no longer match the active job id) and the
   * CANCEL drops a job paused on a performance warning.
   */
  function abandonActiveWorkerJob(error: Error) {
    const job = activeWorkerJob

    if (!job) {
      return
    }

    activeWorkerJob = undefined

    const request: IPivotTransformWorkerRequest = {
      type: 'CANCEL',
      jobId: job.id,
    }

    try {
      worker?.postMessage(request)
    } catch {
      workerTerminate(error)
    }

    job.reject(error)
  }

  function cancelTransform(message = 'Pivot transform was cancelled.') {
    const error = createPivotAbortError(message)

    mainThreadDecision?.reject(error)
    mainThreadDecision = undefined
    abandonActiveWorkerJob(error)
  }

  function continueTransform() {
    if (mainThreadDecision) {
      mainThreadDecision.resolve()
      mainThreadDecision = undefined

      return
    }

    if (activeWorkerJob) {
      const request: IPivotTransformWorkerRequest = {
        type: 'CONTINUE',
        jobId: activeWorkerJob.id,
      }

      try {
        worker?.postMessage(request)
      } catch (error) {
        workerTerminate(error instanceof Error ? error : new Error(String(error)))
      }
    }
  }

  function initWorker() {
    if (worker) {
      return worker
    }

    try {
      worker = new PivotTransformWorker()
    } catch (error) {
      isWorkerUnavailable = true
      throw createPivotWorkerUnavailableError(error)
    }

    hasWorkerResponded = false

    worker.onmessage = (event: MessageEvent<IPivotTransformWorkerResponse>) => {
      const response = event.data
      const activeJob = activeWorkerJob

      hasWorkerResponded = true

      if (!activeJob || response.jobId !== activeJob.id) {
        return
      }

      if (response.type === 'WARNING') {
        activeJob.onPerformanceWarning?.(response.estimate)

        return
      }

      activeWorkerJob = undefined

      if (response.type === 'SUCCESS') {
        activeJob.resolve(response.result)

        return
      }

      if (response.type === 'CANCELLED') {
        activeJob.reject(createPivotAbortError())

        return
      }

      activeJob.reject(new Error(response.message))
    }

    worker.onerror = event => {
      event.preventDefault()

      const error = event.error ?? new Error(event.message || 'Pivot transform worker failed.')

      // A worker that fails before its first answer did not load (e.g. its bundle throws while evaluating)
      if (!hasWorkerResponded) {
        isWorkerUnavailable = true
        workerTerminate(createPivotWorkerUnavailableError(error))

        return
      }

      workerTerminate(error)
    }

    return worker
  }

  function syncWorkerData<T extends IItem>(nextWorker: Worker, data: T[]) {
    const rawData = toRaw(data)

    if (workerData === rawData) {
      return
    }

    dataVersion += 1
    workerData = rawData

    const request: IPivotTransformWorkerRequest<T> = {
      type: 'SET_DATA',
      dataVersion,
      data: rawData,
    }

    try {
      nextWorker.postMessage(request)
    } catch (error) {
      workerData = undefined
      throw error
    }
  }

  function runWorkerTransform<T extends IItem>(payload: IPivotTransformPayload<T>) {
    abandonActiveWorkerJob(createPivotAbortError())

    const nextWorker = initWorker()
    const serialized = serializePivotTransformWorkerPayload(payload)
    const { data, ...workerPayload } = serialized

    syncWorkerData(nextWorker, data)
    jobSequence += 1

    return new Promise<IPivotTransformResult<T>>((resolve, reject) => {
      activeWorkerJob = {
        id: jobSequence,
        resolve: resolve as IActiveWorkerJob['resolve'],
        reject,
        onPerformanceWarning: payload.onPerformanceWarning,
      }

      const request: IPivotTransformWorkerRequest<T> = {
        type: 'TRANSFORM',
        jobId: jobSequence,
        dataVersion,
        aggregationKey: payload.aggregationKey,
        payload: workerPayload,
        // The store keeps the config in a deep ref; its reactive proxy cannot be
        // structured-cloned and would push every transform back to the main thread
        performance: payload.performance && toRaw(payload.performance),
      }

      try {
        nextWorker.postMessage(request)
      } catch (error) {
        activeWorkerJob = undefined
        reject(error instanceof Error ? error : new Error(String(error)))
      }
    })
  }

  async function waitForMainThreadConfirmation<T extends IItem>(
    payload: IPivotTransformPayload<T>,
    estimate: IPivotTransformEstimate,
  ) {
    payload.onPerformanceWarning?.(estimate)

    await new Promise<void>((resolve, reject) => {
      mainThreadDecision = { resolve, reject }
    })
  }

  function runMainThreadTransform<T extends IItem>(payload: IPivotTransformPayload<T>) {
    const sourceData = toRaw(payload.data)
    const cached = payload.aggregationKey
      && mainThreadPrepared?.key === payload.aggregationKey
      && mainThreadPrepared.sourceData === sourceData
      ? mainThreadPrepared.prepared as IPivotPreparedAggregation<T>
      : undefined
    const preparedAggregation = cached ?? preparePivotAggregationData({
      ...payload,
      data: payload.items?.length
        ? applyPivotDataFilters(sourceData, payload.items, { timeZone: payload.groupKeys?.timeZone })
        : sourceData,
      sourceRowCount: sourceData.length,
    })

    if (payload.aggregationKey && !cached) {
      mainThreadPrepared = {
        key: payload.aggregationKey,
        sourceData,
        prepared: preparedAggregation,
      }
    }

    const prepared = projectPivotPreparedAggregation(preparedAggregation, {
      rows: payload.rows,
      columns: payload.columns,
      values: payload.values,
      valuesOnRows: payload.valuesOnRows,
      grandTotalLabel: payload.grandTotalLabel,
    })

    if (isPivotPerformanceOverBudget(prepared.estimate, payload.performance)) {
      return waitForMainThreadConfirmation(payload, prepared.estimate)
        .then(() => materializePivotTransformData(prepared))
    }

    return materializePivotTransformData(prepared)
  }

  const transformPivotDataImmediate = <T extends IItem>(
    sourcePayload: IPivotTransformPayload<T>,
  ): IPivotTransformResult<T> | Promise<IPivotTransformResult<T>> => {
    cancelTransform('Pivot transform was superseded.')

    // Resolved here, on the main thread, for both paths: the worker cannot read the Utilities config
    const payload: IPivotTransformPayload<T> = {
      ...sourcePayload,
      groupKeys: sourcePayload.groupKeys ?? resolvePivotGroupKeyTypes(),
    }
    const useWorker = !isWorkerUnavailable && (payload.useWorker ?? shouldUsePivotTransformWorker({
      dataCount: payload.data.length,
      rowCount: payload.rows.length,
      columnCount: payload.columns.length,
      valueCount: payload.values.length,
      hasSummaryFormat: payload.values.some(value => !!value.summaryFormat),
    }))

    if (useWorker) {
      try {
        return runWorkerTransform(payload).then(result => finish(result, true), fallback)
      } catch (error) {
        return fallback(error)
      }

      function fallback(error: unknown) {
        if (!isPivotWorkerFallbackError(error)) {
          throw error
        }

        workerTerminate()

        return finishMainThread()
      }
    }

    return finishMainThread()

    function finishMainThread() {
      const result = runMainThreadTransform(payload)

      return result instanceof Promise
        ? result.then(result => finish(result, false))
        : finish(result, false)
    }

    function finish(coreResult: IPivotTransformResult<T>, usedWorker: boolean) {
      const result = usedWorker
        ? rehydratePivotTransformResult(coreResult, {
            rows: payload.rows,
            values: payload.values,
          })
        : coreResult

      applyPivotTransformState(payload, result)

      return result
    }
  }

  // Existing callers keep their Promise contract. The owning Pivot can commit
  // small main-thread results before rendering, without asynchronous setup.
  const transformPivotData = async <T extends IItem>(payload: IPivotTransformPayload<T>) => {
    return transformPivotDataImmediate(payload)
  }

  tryOnScopeDispose(() => {
    workerTerminate()
    mainThreadDecision?.reject(createPivotAbortError('Pivot transform was disposed.'))
    mainThreadDecision = undefined
    mainThreadPrepared = undefined
  })

  return {
    transformPivotData,
    transformPivotDataImmediate,
    pivotTransformData,
    pivotTransformDataCore,
    continueTransform,
    cancelTransform,
    workerTerminate,
  }
}
