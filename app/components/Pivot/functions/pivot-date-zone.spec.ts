import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { ComparatorEnum } from '$comparatorEnum'
import type * as GroupKeyModule from './pivot-group-key'
import type * as SerializedFiltersModule from './pivot-filter-serialized-data'
import { toZonedDateTime } from '#layers/utilities/shared/utils/date'

/**
 * Dates near midnight in a zone east of UTC (Prague). Failure modes:
 *  Z1 the worker filtered dates in UTC (`useUtc` missing from its payload) while the main thread filters them in
 *     the local zone, so `2026-01-01T23:30Z` (00:30 on 2 January in Prague) matched `= 2026-01-02` on one side only;
 *  Z2 date groups started at the local midnight of whatever zone ran the code, so a UTC server and a Prague browser
 *     put the same instant into different day groups while the browser hydrated the server HTML;
 *  Z3 a date without a zone (`2026-01-02`) moved to another day when grouped in another zone;
 *  Z4 app-extended date types reached the worker through the Utilities config, which the worker bundle cannot load;
 *  Z5 a `Date` or `Temporal` object built at local midnight moved into the grouping zone and landed on the previous day;
 *  Z6 the worker read date filter days in the zone it runs in while date groups used the grouping zone.
 */

// The machine zone the scenarios need; Node applies a changed `TZ` to later Date calls
const ORIGINAL_TZ = process.env.TZ
process.env.TZ = 'Europe/Prague'

let groupKey: typeof GroupKeyModule
let serializedFilters: typeof SerializedFiltersModule

beforeAll(async () => {
  groupKey = await import('./pivot-group-key')
  serializedFilters = await import('./pivot-filter-serialized-data')
})

afterAll(() => {
  // Assigning `undefined` would set the zone named "undefined"
  if (ORIGINAL_TZ === undefined) {
    delete process.env.TZ
  } else {
    process.env.TZ = ORIGINAL_TZ
  }
})

const LATE_EVENING_UTC = '2026-01-01T23:30:00.000Z'

function dayKey(value: unknown, options?: GroupKeyModule.IPivotGroupKeyOptions, dataType = 'date') {
  return groupKey.createPivotGroupKeyResolver<any>('day', dataType as any, options)({ day: value })
}

describe('pivot date filters in the worker', () => {
  const rows = [{ id: 1, day: LATE_EVENING_UTC }]
  const filters = [{ field: 'day', dataType: 'date', comparator: ComparatorEnum.EQUAL, filterValue: '2026-01-02' }] as const

  it('runs in a zone where the instant falls on 2 January', () => {
    expect(new Date(LATE_EVENING_UTC).getDate()).toBe(2)
  })

  it('filters in the local zone without useUtc, like the main thread (Z1)', () => {
    const kept = serializedFilters.applyPivotSerializedFilters(rows, [...filters], {
      useUtc: false,
      dateTypes: ['date', 'dateSimple'],
    })

    expect(kept.map(row => row.id)).toEqual([1])
  })

  it('filters in UTC with useUtc', () => {
    const kept = serializedFilters.applyPivotSerializedFilters(rows, [...filters], {
      useUtc: true,
      dateTypes: ['date', 'dateSimple'],
    })

    expect(kept).toEqual([])
  })

  it('reads the day of an instant in the grouping zone, and keeps the day of other values (Z6)', () => {
    const zoneRows = [
      ...rows,
      { id: 2, day: new Date(2026, 0, 2) },
      { id: 3, day: '2026-01-02T00:30:00' },
    ]
    const kept = serializedFilters.applyPivotSerializedFilters(zoneRows, [...filters], {
      useUtc: false,
      dateTypes: ['date', 'dateSimple'],
      timeZone: 'UTC',
    })

    expect(kept.map(row => row.id)).toEqual([2, 3])
  })
})

describe('pivot date group keys in a zone', () => {
  it('starts the day of an instant at midnight in the grouping zone (Z2)', () => {
    expect(dayKey(LATE_EVENING_UTC, { timeZone: 'UTC' })).toBe(String(Date.parse('2026-01-01T00:00:00Z')))
    expect(dayKey(LATE_EVENING_UTC, { timeZone: 'Europe/Prague' })).toBe(String(Date.parse('2026-01-01T23:00:00Z')))
    expect(dayKey(LATE_EVENING_UTC, { timeZone: 'Pacific/Auckland' })).toBe(String(Date.parse('2026-01-01T11:00:00Z')))
  })

  it('keeps a date without a zone on its day in every grouping zone (Z3)', () => {
    expect(dayKey('2026-01-02', { timeZone: 'UTC' })).toBe(String(Date.parse('2026-01-02T00:00:00Z')))
    expect(dayKey('2026-01-02T18:45:00', { timeZone: 'UTC' })).toBe(String(Date.parse('2026-01-02T00:00:00Z')))
    expect(dayKey('2026-01-02', { timeZone: 'America/New_York' })).toBe(String(Date.parse('2026-01-02T05:00:00Z')))
  })

  it('keeps a Date or Temporal object on its own calendar day in every grouping zone (Z5)', () => {
    // Local midnight in Prague, which is still 1 January in UTC
    const localMidnight = new Date(2026, 0, 2)
    const expectedUtc = String(Date.parse('2026-01-02T00:00:00Z'))
    const expectedAuckland = String(Date.parse('2026-01-01T11:00:00Z'))

    expect(dayKey(localMidnight, { timeZone: 'UTC' })).toBe(expectedUtc)
    expect(dayKey(toZonedDateTime(localMidnight), { timeZone: 'UTC' })).toBe(expectedUtc)
    expect(dayKey(new Date(2026, 0, 2, 23, 30), { timeZone: 'Pacific/Auckland' })).toBe(expectedAuckland)
    expect(dayKey(toZonedDateTime('2026-01-02T23:30:00'), { timeZone: 'Pacific/Auckland' })).toBe(expectedAuckland)
  })

  it('uses the zone the code runs in without a grouping zone', () => {
    expect(dayKey(LATE_EVENING_UTC)).toBe(String(new Date(2026, 0, 2).getTime()))
    expect(dayKey('2026-01-02')).toBe(String(new Date(2026, 0, 2).getTime()))
  })

  it('leaves invalid and missing dates without a day', () => {
    expect(dayKey('not a date', { timeZone: 'UTC' })).toBe('')
    expect(dayKey(undefined, { timeZone: 'UTC' })).toBe('')
  })

  it('groups and sorts an app-extended date type only from the types it is given (Z4)', () => {
    const options = { dateTypes: ['shipDate', 'shipDateSimple'] as any[] }
    const comparator = groupKey.getPivotGroupKeyComparator('shipDate' as any, 'cs-CZ', options)

    expect(dayKey('2026-01-02T18:45:00', options, 'shipDate')).toBe(String(new Date(2026, 0, 2).getTime()))
    expect(dayKey('2026-01-02T18:45:00', undefined, 'shipDate')).toBe('2026-01-02T18:45:00')
    expect(['10', '9'].toSorted(comparator)).toEqual(['9', '10'])
    expect(groupKey.getPivotGroupKeyValue('1767308400000', 'shipDate' as any, options)).toBe(1767308400000)
  })
})
