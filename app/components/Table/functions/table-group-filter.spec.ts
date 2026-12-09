import { describe, expect, it } from 'vitest'

import { tableGroupFilter } from './table-group-levels'
import { tableGroupLines } from './table-group-model'
import { tableGroupings, tableResolveGrouping } from './table-groupings'
import type { ITableFilterItem } from '../types/table-filter-item.type'
import type { ITableGroupColumn } from '../types/table-group.type'

// A group as filters (gentl-solid's `toFilter` tests, on Vue's flat filter items)

type Person = {
  id: number
  started?: string | null
  hired?: string | null
  salary?: number | null
  department?: string | null
  active?: boolean
}

const COLUMNS: ITableGroupColumn<Person>[] = [
  { field: 'started', dataType: 'datetime', filterField: 'startedAt' },
  { field: 'hired', dataType: 'date' },
  { field: 'salary', dataType: 'number' },
  { field: 'department' },
  { field: 'active', dataType: 'boolean' },
]

const column = (field: string) => COLUMNS.find(item => item.field === field)!

/** The ids of `rows` the filters find, as a server would: the filters ANDed, dates compared as instants or days */
function matches(rows: Person[], filters: ITableFilterItem[]) {
  const fieldOf = (filterField: string) => COLUMNS.find(item => (item.filterField ?? item.field) === filterField)!.field
  const comparable = (value: unknown) => {
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T.*Z$/.test(value)) {
      return Temporal.Instant.from(value).epochMilliseconds
    }

    return value
  }

  return rows
    .filter(row => filters.every(filter => {
      const value = comparable(row[fieldOf(filter.field as string) as keyof Person])
      const target = comparable(filter.value)

      switch (filter.comparator) {
        case 'eq':
        case 'is':
          return value === target
        case 'stw':
          return typeof value === 'string' && value.startsWith(String(target))
        case 'gte':
          return value != null && (value as number) >= (target as number)
        case 'lt':
          return value != null && (value as number) < (target as number)
        case 'is.$empty':
          return value == null || value === ''
        default:
          throw new Error(`No ${filter.comparator}`)
      }
    }))
    .map(row => row.id)
}

function filterOf(field: string, by: string, key: Person[keyof Person] | number | string, timeZone = 'UTC') {
  return tableResolveGrouping(column(field), by)!.toFilter!(key as never, column(field), { timeZone })
}

describe('tableGroupFilter', () => {
  it('makes a group a filter of its path, and none when a level has no toFilter', () => {
    const rows: Person[] = [
      { id: 1, department: 'IT', active: true },
      { id: 2, department: 'IT', active: false },
      { id: 3, department: null, active: true },
    ]
    const result = tableGroupLines(rows, [{ field: 'department' }, { field: 'active' }], {
      columns: COLUMNS,
      timeZone: 'UTC',
      emptyLabel: '(empty)',
    })
    const inner = result.groups.find(item => item.id === 'department:value=IT/active:value=true')!
    const filters = tableGroupFilter(inner, COLUMNS, { timeZone: 'UTC' })!

    expect(filters).toEqual([
      { field: 'department', comparator: 'eq', value: 'IT' },
      { field: 'active', comparator: 'is', value: true, dataType: 'boolean' },
    ])
    expect(matches(rows, filters)).toEqual([1])

    const custom: ITableGroupColumn<Person>[] = [
      { field: 'department', groupings: [tableGroupings.custom({ id: 'mine', label: 'Mine', key: () => 'x' })] },
    ]

    expect(tableGroupFilter({ path: [{ field: 'department', by: 'mine', key: 'x' }] }, custom, { timeZone: 'UTC' }))
      .toBeUndefined()
    expect(tableGroupFilter({ path: [{ field: 'gone', by: 'value', key: 'x' }] }, COLUMNS, { timeZone: 'UTC' }))
      .toBeUndefined()
  })

  it('filters a date-time group as a range of instants in the Table zone, a date group as days', () => {
    const rows: Person[] = [
      { id: 1, started: '2024-10-31T23:30:00Z' }, // November 1 in Prague
      { id: 2, started: '2024-11-30T23:30:00Z' }, // December 1 in Prague
      { id: 3, started: '2024-11-15T12:00:00Z' },
    ]

    expect(matches(rows, filterOf('started', 'month', '2024-11', 'Europe/Prague'))).toEqual([1, 3])
    expect(matches(rows, filterOf('started', 'hour', '2024-11-15T13', 'Europe/Prague'))).toEqual([3])
    expect(matches(rows, filterOf('started', 'week', '2024-W48', 'Europe/Prague'))).toEqual([2])
    expect(filterOf('started', 'year', '2024', 'Europe/Prague')).toEqual([
      { field: 'startedAt', comparator: 'gte', value: '2023-12-31T23:00:00Z', dataType: 'datetime' },
      { field: 'startedAt', comparator: 'lt', value: '2024-12-31T23:00:00Z', dataType: 'datetime' },
    ])
    expect(filterOf('hired', 'month', '2024-11')).toEqual([
      { field: 'hired', comparator: 'gte', value: '2024-11-01', dataType: 'date' },
      { field: 'hired', comparator: 'lt', value: '2024-12-01', dataType: 'date' },
    ])
    expect(filterOf('started', 'year', null)).toEqual([
      { field: 'startedAt', comparator: 'is.$empty', dataType: 'datetime' },
    ])
    expect(() => filterOf('started', 'year', 'soon')).toThrow(RangeError)
  })

  it('filters width bands, bands from a start and edge bands on the edges their keys come from', () => {
    const rows: Person[] = [39_999, 40_000, 49_999, 50_000, null].map((salary, id) => ({ id, salary }))

    expect(matches(rows, filterOf('salary', 'band:10000', 40_000))).toEqual([1, 2])
    expect(matches(rows, filterOf('salary', 'band:10000', null))).toEqual([4])

    // A value near an edge is in the band whose filter finds it
    const near: Person[] = [{ id: 1, salary: 0.6999999999 }]
    const key = tableResolveGrouping(column('salary'), 'band:0.1')!.key(0.6999999999, near[0]!)

    expect(matches(near, filterOf('salary', 'band:0.1', key))).toEqual([1])

    const bands = tableGroupings.bands(25_000, 10_000)
    const from: Person[] = [9_999, 10_000, 34_999, 35_000].map((salary, id) => ({ id, salary }))

    expect(matches(from, bands.toFilter!(10_000, column('salary'), { timeZone: 'UTC' }))).toEqual([1, 2])

    const edges = tableGroupings.bands({ edges: [1_000, 5_000] })

    expect(edges.toFilter!(0, column('salary'), { timeZone: 'UTC' }).map(item => item.comparator)).toEqual(['lt'])
    expect(edges.toFilter!(2, column('salary'), { timeZone: 'UTC' }).map(item => item.comparator)).toEqual(['gte'])
    expect(() => edges.toFilter!(3, column('salary'), { timeZone: 'UTC' })).toThrow(RangeError)
  })

  it('filters a value group by equality, a boolean with is, a first letter with starts-with', () => {
    const rows: Person[] = [
      { id: 1, active: true, department: 'IT' },
      { id: 2, active: false, department: null },
      { id: 3, active: false, department: 'Info' },
    ]

    expect(matches(rows, filterOf('active', 'value', true))).toEqual([1])
    expect(matches(rows, filterOf('department', 'value', 'IT'))).toEqual([1])
    expect(matches(rows, filterOf('department', 'value', null))).toEqual([2])
    expect(matches(rows, filterOf('department', 'firstLetter', 'I'))).toEqual([1, 3])
  })
})

describe('tableGroupFilter through the shipped filterData', () => {
  it('finds a Prague month\'s rows near midnight, and only them', async () => {
    const { filterData } = await import('#layers/utilities/app/functions/filter-data')
    const rows = [
      { id: 1, started: '2024-10-31T22:30:00Z' }, // October 31, 23:30 in Prague
      { id: 2, started: '2024-10-31T23:30:00Z' }, // November 1, 00:30 in Prague
      { id: 3, started: '2024-11-30T22:30:00Z' }, // November 30, 23:30 in Prague
      { id: 4, started: '2024-11-30T23:30:00Z' }, // December 1, 00:30 in Prague
      { id: 5, started: null },
    ]
    const column = { field: 'started', dataType: 'datetime' as const }
    const filters = tableResolveGrouping(column, 'month')!.toFilter!('2024-11', column, { timeZone: 'Europe/Prague' })
    const found = filterData({ data: rows, filters: filters as never, normalizeText: (text: string) => text, timeZone: 'Europe/Prague' })

    expect(found.map(row => row.id)).toEqual([2, 3])

    const empty = tableResolveGrouping(column, 'month')!.toFilter!(null, column, { timeZone: 'Europe/Prague' })

    expect(filterData({ data: rows, filters: empty as never, normalizeText: (text: string) => text }).map(row => row.id))
      .toEqual([5])
  })
})
