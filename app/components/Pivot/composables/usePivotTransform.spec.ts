import type * as PivotTransformComposable from './usePivotTransform'
import { effectScope, isReactive, reactive, ref } from 'vue'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  throwDataCloneOn: undefined as string | undefined,
  throwOnCreate: false,
  workers: [] as any[],
}))

vi.mock('../workers/pivot-transform.worker?worker', () => ({
  default: class FakePivotWorker {
    onerror?: (event: any) => void
    onmessage?: (event: any) => void
    messages: any[] = []
    terminated = false

    constructor() {
      if (mocks.throwOnCreate) {
        throw new DOMException('Worker scripts are blocked.', 'SecurityError')
      }

      mocks.workers.push(this)
    }

    postMessage(message: any) {
      this.messages.push(message)

      if (mocks.throwDataCloneOn === message.type) {
        throw new DOMException('The object could not be cloned.', 'DataCloneError')
      }
    }

    terminate() {
      this.terminated = true
    }

    respond(message: any) {
      this.onmessage?.({ data: message })
    }

    fail(error: Error) {
      this.onerror?.({ error, preventDefault: vi.fn() })
    }
  },
}))

const summary = {
  SUM: 'SUM' as SummaryEnum,
  COUNT: 'COUNT' as SummaryEnum,
  AVERAGE: 'AVERAGE' as SummaryEnum,
  MEDIAN: 'MEDIAN' as SummaryEnum,
}

const emptyResult = {
  data: [],
  valueColumns: [],
  valueHeaderRows: [],
  columnTree: [],
  estimate: {
    sourceRowCount: 1,
    projectedRowCount: 0,
    valueColumnCount: 0,
    logicalCellCount: 0,
  },
}

let usePivotTransform: typeof PivotTransformComposable.usePivotTransform

beforeAll(async () => {
  vi.stubGlobal('Worker', class {})
  usePivotTransform = (await import('./usePivotTransform')).usePivotTransform
})

beforeEach(() => {
  mocks.throwDataCloneOn = undefined
  mocks.throwOnCreate = false
  mocks.workers = []
})

function createPayload(data = [{ group: 'A', amount: 1 }]) {
  return {
    data,
    rows: [{
      field: 'group',
      dataType: 'string',
      minWidth: 100,
      width: '100px',
      widthResolved: '100px',
      resizable: true,
    }],
    columns: [],
    values: [{
      measureId: 'amount-sum',
      field: 'amount',
      summaryType: summary.SUM,
      widthResolved: '80px',
      _label: 'Amount',
    }],
    state: {
      collapsedGroupIds: new Set<string>(),
      collapsedColumnGroupIds: new Set<string>(),
    },
    collapseConfig: undefined,
    isFirstRender: ref(false),
    useWorker: true,
    aggregationKey: 'source-1:aggregation-1',
  } as any
}

function getTransformMessage(worker: any) {
  return worker.messages.find((message: any) => message.type === 'TRANSFORM')
}

function getTransformMessages(worker: any) {
  return worker.messages.filter((message: any) => message.type === 'TRANSFORM')
}

describe('pivot transform job lifecycle', () => {
  it('commits a main-thread result synchronously and preserves the Promise API', async () => {
    const transform = usePivotTransform()
    const payload = { ...createPayload(), useWorker: false }
    const result = transform.transformPivotDataImmediate(payload)
    expect(result).not.toBeInstanceOf(Promise)
    expect(result).toHaveProperty('data')
    const asyncResult = transform.transformPivotData(payload)
    expect(asyncResult).toBeInstanceOf(Promise)
    expect(await asyncResult).toEqual(result)
  })

  it('keeps an immediate transform pending until its performance warning is approved', async () => {
    const transform = usePivotTransform()
    const onPerformanceWarning = vi.fn()
    const result = transform.transformPivotDataImmediate({
      ...createPayload([{ group: 'A', amount: 1 }, { group: 'B', amount: 2 }]),
      useWorker: false,
      performance: { sourceRowWarningThreshold: 1 },
      onPerformanceWarning,
    })
    expect(result).toBeInstanceOf(Promise)
    expect(onPerformanceWarning).toHaveBeenCalledOnce()
    transform.continueTransform()
    await expect(result).resolves.toHaveProperty('data')
  })

  it('posts a reactive performance config to the worker as a cloneable request', async () => {
    const transform = usePivotTransform()
    // The store holds `performance` in a deep ref, so the payload carries its reactive proxy
    const result = transform.transformPivotData({
      ...createPayload(),
      performance: reactive({ sourceRowWarningThreshold: 1000 }),
    })
    const worker = mocks.workers[0]
    const job = getTransformMessage(worker)

    // A real Worker structured-clones each message and throws DataCloneError on a proxy
    expect(isReactive(job.performance)).toBe(false)
    expect(() => structuredClone(job)).not.toThrow()
    expect(job.performance).toEqual({ sourceRowWarningThreshold: 1000 })
    worker.respond({ type: 'SUCCESS', jobId: job.jobId, result: emptyResult })
    await expect(result).resolves.toHaveProperty('data')
  })

  it('rejects a superseded job, ignores its stale result, and keeps the worker', async () => {
    const transform = usePivotTransform()
    const data = [{ group: 'A', amount: 1 }]
    const first = transform.transformPivotData(createPayload(data))
    const firstOutcome = first.catch(error => error)
    const worker = mocks.workers[0]
    const firstJob = getTransformMessage(worker)
    const second = transform.transformPivotData(createPayload(data))
    const secondJob = getTransformMessages(worker).at(-1)

    // The worker answers in order: the superseded job first, then the current one
    worker.respond({ type: 'SUCCESS', jobId: firstJob.jobId, result: { ...emptyResult, stale: true } })
    worker.respond({ type: 'SUCCESS', jobId: secondJob.jobId, result: emptyResult })

    await expect(firstOutcome).resolves.toMatchObject({ name: 'AbortError' })
    await expect(second).resolves.not.toHaveProperty('stale')
    expect(mocks.workers).toHaveLength(1)
    expect(worker.terminated).toBe(false)
    expect(worker.messages.filter((message: any) => message.type === 'SET_DATA')).toHaveLength(1)
  })

  it('cancels a superseded job so the worker drops its prepared result', async () => {
    const transform = usePivotTransform()
    const first = transform.transformPivotData(createPayload())
    const firstOutcome = first.catch(error => error)
    const worker = mocks.workers[0]
    const firstJob = getTransformMessage(worker)

    transform.transformPivotData(createPayload()).catch(() => {})

    const cancelIndex = worker.messages.findIndex((message: any) => message.type === 'CANCEL')
    const secondTransformIndex = worker.messages.findLastIndex((message: any) => message.type === 'TRANSFORM')

    expect(worker.messages[cancelIndex]).toEqual({ type: 'CANCEL', jobId: firstJob.jobId })
    expect(cancelIndex).toBeLessThan(secondTransformIndex)
    await expect(firstOutcome).resolves.toMatchObject({ name: 'AbortError' })
  })

  it('does not let late messages of a superseded job settle the current one', async () => {
    const transform = usePivotTransform()
    const onPerformanceWarning = vi.fn()
    const first = transform.transformPivotData(createPayload())
    const worker = mocks.workers[0]
    const firstJob = getTransformMessage(worker)

    first.catch(() => {})

    const second = transform.transformPivotData({ ...createPayload(), onPerformanceWarning })
    const secondJob = getTransformMessages(worker).at(-1)
    let settled = false

    second.finally(() => settled = true).catch(() => {})

    worker.respond({ type: 'WARNING', jobId: firstJob.jobId, estimate: emptyResult.estimate })
    worker.respond({ type: 'CANCELLED', jobId: firstJob.jobId })
    worker.respond({ type: 'ERROR', jobId: firstJob.jobId, message: 'stale failure' })
    await Promise.resolve()

    expect(onPerformanceWarning).not.toHaveBeenCalled()
    expect(settled).toBe(false)

    worker.respond({ type: 'SUCCESS', jobId: secondJob.jobId, result: emptyResult })
    await expect(second).resolves.toMatchObject({ data: [] })
  })

  it('sends new source data to the same worker after a superseded job', async () => {
    const transform = usePivotTransform()
    const first = transform.transformPivotData(createPayload([{ group: 'A', amount: 1 }]))
    const worker = mocks.workers[0]

    first.catch(() => {})

    const second = transform.transformPivotData(createPayload([{ group: 'B', amount: 2 }]))
    const secondJob = getTransformMessages(worker).at(-1)
    const setDataMessages = worker.messages.filter((message: any) => message.type === 'SET_DATA')

    expect(mocks.workers).toHaveLength(1)
    expect(setDataMessages).toHaveLength(2)
    expect(secondJob.dataVersion).toBe(setDataMessages.at(-1).dataVersion)

    worker.respond({ type: 'SUCCESS', jobId: secondJob.jobId, result: emptyResult })
    await expect(second).resolves.toMatchObject({ data: [] })
  })

  it('keeps a warned job pending and resumes the prepared job', async () => {
    const transform = usePivotTransform()
    const onPerformanceWarning = vi.fn()
    const result = transform.transformPivotData({
      ...createPayload(),
      onPerformanceWarning,
    })
    const worker = mocks.workers[0]
    const job = getTransformMessage(worker)

    worker.respond({
      type: 'WARNING',
      jobId: job.jobId,
      estimate: { ...emptyResult.estimate, logicalCellCount: 300_000 },
    })

    expect(onPerformanceWarning).toHaveBeenCalledOnce()
    transform.continueTransform()
    expect(worker.messages.at(-1)).toEqual({ type: 'CONTINUE', jobId: job.jobId })

    worker.respond({ type: 'SUCCESS', jobId: job.jobId, result: emptyResult })
    await expect(result).resolves.toMatchObject({ data: [] })
  })

  it('settles cancellation, worker failure, and disposal', async () => {
    const cancelledTransform = usePivotTransform()
    const cancelled = cancelledTransform.transformPivotData(createPayload())
    const cancelledWorker = mocks.workers.at(-1)

    cancelledTransform.cancelTransform()
    await expect(cancelled).rejects.toMatchObject({ name: 'AbortError' })
    expect(cancelledWorker.messages.at(-1)).toMatchObject({ type: 'CANCEL' })
    expect(cancelledWorker.terminated).toBe(false)

    // A worker that already answered and then fails is broken at run time, not unavailable
    const failedTransform = usePivotTransform()
    const answered = failedTransform.transformPivotData(createPayload())
    const failedWorker = mocks.workers.at(-1)

    failedWorker.respond({ type: 'SUCCESS', jobId: getTransformMessage(failedWorker).jobId, result: emptyResult })
    await answered

    const failed = failedTransform.transformPivotData(createPayload())

    failedWorker.fail(new Error('worker failed'))
    await expect(failed).rejects.toThrow('worker failed')

    const scope = effectScope()
    const disposedTransform = scope.run(usePivotTransform)!
    const disposed = disposedTransform.transformPivotData(createPayload())

    scope.stop()
    await expect(disposed).rejects.toMatchObject({ name: 'AbortError' })
    expect(mocks.workers.at(-1).terminated).toBe(true)
  })

  it('sends the source snapshot once for configuration-only jobs', async () => {
    const transform = usePivotTransform()
    const data = [{ group: 'A', amount: 1 }]
    const first = transform.transformPivotData(createPayload(data))
    const worker = mocks.workers[0]
    const firstJob = getTransformMessage(worker)

    worker.respond({ type: 'SUCCESS', jobId: firstJob.jobId, result: emptyResult })
    await first

    const second = transform.transformPivotData({
      ...createPayload(data),
      valuesOnRows: true,
    })
    const secondJob = worker.messages.filter((message: any) => message.type === 'TRANSFORM').at(-1)

    worker.respond({ type: 'SUCCESS', jobId: secondJob.jobId, result: emptyResult })
    await second

    expect(worker.messages.filter((message: any) => message.type === 'SET_DATA')).toHaveLength(1)
  })

  it('falls back to the main thread when the worker fails before its first answer, and stays there', async () => {
    const transform = usePivotTransform()
    const pending = transform.transformPivotData(createPayload())
    const worker = mocks.workers[0]

    // E.g. the production worker bundle throws while it evaluates
    worker.fail(new ReferenceError('extendUtilitiesConfig is not defined'))

    const result = await pending

    expect(result.data).not.toHaveLength(0)
    expect(worker.terminated).toBe(true)

    // Later transforms do not retry the worker
    const next = await transform.transformPivotData(createPayload([{ group: 'B', amount: 2 }]))

    expect(next.data).not.toHaveLength(0)
    expect(mocks.workers).toHaveLength(1)
  })

  it('falls back to the main thread when the worker cannot be created', async () => {
    mocks.throwOnCreate = true
    const transform = usePivotTransform()
    const result = await transform.transformPivotData(createPayload())

    expect(result.data).not.toHaveLength(0)
    expect(mocks.workers).toHaveLength(0)
  })

  it('sends the worker the useUtc setting and the resolved date types and grouping zone', async () => {
    const transform = usePivotTransform()
    const result = transform.transformPivotData({
      ...createPayload(),
      groupKeys: { dateTypes: ['date', 'dateSimple', 'shipDate'], numberTypes: ['number'], timeZone: 'UTC' },
    })
    const worker = mocks.workers[0]
    const job = getTransformMessage(worker)

    // Without useUtc the worker filtered dates in UTC (`$date` reads a present but undefined `utc` as UTC)
    expect(job.payload.useUtc).toBe(false)
    expect(job.payload.groupKeys).toEqual({
      dateTypes: ['date', 'dateSimple', 'shipDate'],
      numberTypes: ['number'],
      timeZone: 'UTC',
    })
    expect(() => structuredClone(job)).not.toThrow()
    worker.respond({ type: 'SUCCESS', jobId: job.jobId, result: emptyResult })
    await result
  })

  it('resolves the date types from the Utilities config when the caller passes none', async () => {
    const transform = usePivotTransform()
    const result = transform.transformPivotData(createPayload())
    const worker = mocks.workers[0]
    const job = getTransformMessage(worker)

    expect(job.payload.groupKeys.dateTypes).toEqual(expect.arrayContaining(['date', 'dateSimple', 'datetime']))
    expect(job.payload.groupKeys.numberTypes).toEqual(expect.arrayContaining(['number']))
    worker.respond({ type: 'SUCCESS', jobId: job.jobId, result: emptyResult })
    await result
  })

  it.each(['SET_DATA', 'TRANSFORM']) (
    'falls back to the main thread when %s cannot be cloned',
    async messageType => {
      mocks.throwDataCloneOn = messageType
      const transform = usePivotTransform()
      const result = await transform.transformPivotData(createPayload())

      expect(result.data).not.toHaveLength(0)
      expect(mocks.workers[0].terminated).toBe(true)
    },
  )
})
