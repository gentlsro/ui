import { ref } from 'vue'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { ComparatorEnum } from '$comparatorEnum'
import type * as GroupKeyTypesModule from './pivot-group-key-types'
import type * as PivotTransformComposable from '../composables/usePivotTransform'
import type { PivotItem as PivotItemClass } from '../models/pivot-item.model'

// The transforms below run on the main thread, as while hydrating
vi.mock('../workers/pivot-transform.worker?worker', () => ({ default: class {} }))

// A Prague browser hydrating the HTML of a UTC server
const ORIGINAL_TZ = process.env.TZ
process.env.TZ = 'Europe/Prague'
let resolvePivotGroupKeyTypes: typeof GroupKeyTypesModule.resolvePivotGroupKeyTypes
let PivotItem: typeof PivotItemClass
let usePivotTransform: typeof PivotTransformComposable.usePivotTransform

beforeAll(async () => {
  ;({ resolvePivotGroupKeyTypes } = await import('./pivot-group-key-types'))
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

describe('pivot filters during hydration', () => {
  it('filters dates in the grouping zone on the main thread', () => {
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
