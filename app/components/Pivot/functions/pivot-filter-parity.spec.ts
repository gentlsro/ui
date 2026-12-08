import { ref } from 'vue'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { ComparatorEnum } from '$comparatorEnum'
import type * as ApplyDataFiltersModule from './pivot-apply-data-filters'
import type * as FilterItemsModule from './pivot-filter-items'
import type * as GroupKeyTypesModule from './pivot-group-key-types'
import type * as TransformCoreModule from './pivot-transform-data-core'
import type * as WorkerPayloadModule from './pivot-transform-worker-payload'
import type * as PivotTransformComposable from '../composables/usePivotTransform'
import type { PivotItem as PivotItemClass } from '../models/pivot-item.model'

// An app-extended number type, configured as `dataTypeExtend.numberDataTypes`
vi.mock('$utilsConfig', async importOriginal => {
  const { default: config } = await importOriginal<{ default: Record<string, any> }>()

  return {
    default: {
      ...config,
      dataTypeExtend: { ...config.dataTypeExtend, numberDataTypes: ['number', 'numberSimple', 'amount'] },
    },
  }
})

// The transforms below run on the main thread, as while hydrating
vi.mock('../workers/pivot-transform.worker?worker', () => ({ default: class {} }))

/**
 * The worker and the main thread must keep the same rows, or the totals
 * change with the row count that picks the path. Failure modes:
 *  P1 the worker filtered without the app's number types, so `in [15]` on an
 *     app-extended number type compared normalized text and also kept 1.5 and -15;
 *  P2 date filters read instants in the browser's zone while date groups used the
 *     server's zone during hydration, so a UTC server dropped a row a Prague browser kept.
 */

// A Prague browser hydrating the HTML of a UTC server
const ORIGINAL_TZ = process.env.TZ
process.env.TZ = 'Europe/Prague'

let applyPivotDataFilters: typeof ApplyDataFiltersModule.applyPivotDataFilters
let hasPivotActiveDateFilter: typeof FilterItemsModule.hasPivotActiveDateFilter
let resolvePivotGroupKeyTypes: typeof GroupKeyTypesModule.resolvePivotGroupKeyTypes
let preparePivotAggregationData: typeof TransformCoreModule.preparePivotAggregationData
let serializePivotTransformWorkerPayload: typeof WorkerPayloadModule.serializePivotTransformWorkerPayload
let PivotItem: typeof PivotItemClass
let usePivotTransform: typeof PivotTransformComposable.usePivotTransform

beforeAll(async () => {
  ;({ applyPivotDataFilters } = await import('./pivot-apply-data-filters'))
  ;({ hasPivotActiveDateFilter } = await import('./pivot-filter-items'))
  ;({ resolvePivotGroupKeyTypes } = await import('./pivot-group-key-types'))
  ;({ preparePivotAggregationData } = await import('./pivot-transform-data-core'))
  ;({ serializePivotTransformWorkerPayload } = await import('./pivot-transform-worker-payload'))
  ;({ PivotItem } = await import('../models/pivot-item.model'))
  ;({ usePivotTransform } = await import('../composables/usePivotTransform'))
})

afterAll(() => {
  // Assigning `undefined` would set the zone named "undefined"
  if (ORIGINAL_TZ === undefined) {
    delete process.env.TZ
  } else {
    process.env.TZ = ORIGINAL_TZ
  }
})

function createFilterItem(options: { field: string, dataType: string, comparator: ComparatorEnum, filterValue: unknown }) {
  const { field, dataType, comparator, filterValue } = options

  return new PivotItem<IItem>({
    field,
    dataType: dataType as any,
    usage: { filter: [{ index: 0, comparator, filterValue }] },
  })
}

/** The rows each path keeps: the main thread through `useFiltering`, the worker through its payload */
function filterOnBothPaths(data: IItem[], items: PivotItemClass<IItem>[], timeZone?: string) {
  const groupKeys = { ...resolvePivotGroupKeyTypes(), timeZone }
  const workerPayload = serializePivotTransformWorkerPayload({ data, rows: [], columns: [], values: [], items, groupKeys })

  return {
    mainThread: applyPivotDataFilters(data, items, { timeZone }).map(row => row.id),
    worker: preparePivotAggregationData(workerPayload).filteredData.map(row => row.id),
  }
}

describe('pivot filters on the worker and the main thread', () => {
  it('compares an app-extended number type by value on both paths (P1)', () => {
    const data = [15, 1.5, -15, 150, '15'].map((amount, id) => ({ id, amount }))
    const items = [createFilterItem({ field: 'amount', dataType: 'amount', comparator: ComparatorEnum.IN, filterValue: [15] })]
    const kept = filterOnBothPaths(data, items)

    expect(kept.mainThread).toEqual([0, 4])
    expect(kept.worker).toEqual(kept.mainThread)
  })

  it('reads date filter days in the grouping zone on both paths (P2)', () => {
    const data = [
      { id: 1, day: '2026-01-01T23:30:00.000Z' },
      { id: 2, day: Date.parse('2026-01-01T23:30:00.000Z') },
      { id: 3, day: '2026-01-02T08:00:00' },
      { id: 4, day: new Date(2026, 0, 2) },
    ]
    const items = [createFilterItem({ field: 'day', dataType: 'date', comparator: ComparatorEnum.EQUAL, filterValue: '2026-01-02' })]
    const hydrating = filterOnBothPaths(data, items, 'UTC')
    const mounted = filterOnBothPaths(data, items)

    // In UTC the instants fall on 1 January; a date without a zone and a local `Date` keep their day
    expect(hydrating.mainThread).toEqual([3, 4])
    expect(hydrating.worker).toEqual(hydrating.mainThread)
    expect(mounted.mainThread).toEqual([1, 2, 3, 4])
    expect(mounted.worker).toEqual(mounted.mainThread)
  })

  it('needs the zone only for an active date filter', () => {
    const dateFilter = createFilterItem({ field: 'day', dataType: 'date', comparator: ComparatorEnum.EQUAL, filterValue: '2026-01-02' })
    const emptyDateFilter = createFilterItem({ field: 'day', dataType: 'date', comparator: ComparatorEnum.EQUAL, filterValue: undefined })
    const numberFilter = createFilterItem({ field: 'amount', dataType: 'number', comparator: ComparatorEnum.EQUAL, filterValue: 1 })

    expect(hasPivotActiveDateFilter([numberFilter, dateFilter])).toBe(true)
    expect(hasPivotActiveDateFilter([numberFilter, emptyDateFilter])).toBe(false)
    expect(hasPivotActiveDateFilter([new PivotItem<IItem>({ field: 'day', dataType: 'date' })])).toBe(false)
  })

  it('filters dates in the grouping zone on the main-thread transform that hydrates (P2)', () => {
    const data = [
      { id: 1, group: 'instant', day: '2026-01-01T23:30:00.000Z' },
      { id: 2, group: 'wall clock', day: '2026-01-02T08:00:00' },
    ]
    const items = [createFilterItem({ field: 'day', dataType: 'date', comparator: ComparatorEnum.EQUAL, filterValue: '2026-01-02' })]

    function transformGroups(timeZone?: string) {
      const result = usePivotTransform().transformPivotDataImmediate({
        data,
        rows: [new PivotItem<IItem>({ field: 'group', dataType: 'string' })],
        columns: [],
        values: [],
        items,
        state: { collapsedGroupIds: new Set<string>(), collapsedColumnGroupIds: new Set<string>() },
        collapseConfig: undefined,
        isFirstRender: ref(false),
        groupKeys: { ...resolvePivotGroupKeyTypes(), timeZone },
        useWorker: false,
      })

      if (result instanceof Promise) {
        throw new TypeError('The main-thread transform was expected to finish synchronously')
      }

      return [...new Set(result.data.map(item => item.groupPath[0]).filter(Boolean))]
    }

    expect(transformGroups('UTC')).toEqual(['wall clock'])
    expect(transformGroups()).toEqual(['instant', 'wall clock'])
  })
})
