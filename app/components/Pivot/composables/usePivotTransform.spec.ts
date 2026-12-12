import type * as PivotTransformComposable from './usePivotTransform'
import { effectScope, ref } from 'vue'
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
