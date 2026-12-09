import type { ExtendedDataType as DataType } from '$dataType'
import { describe, expect, it } from 'vitest'

import { tableComputeAggregate } from './table-group-aggregate'
import { tableBandStart } from './table-group-bands'
import { tableParseGroupBy, tableSerializeGroupBy } from './table-group-codec'
import { tableGroupId } from './table-group-key'
import {
  tableDefaultCollapsedGroups,
  tableGroupLevelsSorted,
  tableGroupSortItems,
  tableMergeGroupSort,
  tableNormalizeGroupLevels,
} from './table-group-levels'
import { tableGroupLines } from './table-group-model'
import type { ITableGroupLines, ITableGroupLinesOptions } from './table-group-model'
import { tableGroupValueKind, tableToGroupValue } from './table-group-value'
import { tableDefaultGroupings, tableGroupings, tableResolveGrouping } from './table-groupings'
import type { ITableGroupColumn, ITableGroupLevel } from '../types/table-group.type'

type Person = {
  id: number
  name?: string | null
  started?: string | null
  hired?: string | null
  salary?: number | string | null
  department?: string | null
  active?: boolean
}

const COLUMNS: ITableGroupColumn<Person>[] = [
  { field: 'id', dataType: 'number' },
  { field: 'name', dataType: 'string' },
  { field: 'started', dataType: 'datetime', filterField: 'startedAt' },
  { field: 'hired', dataType: 'date' },
  { field: 'salary', dataType: 'number', aggregate: 'SUM' },
  { field: 'department' },
  { field: 'active', dataType: 'boolean' },
]

const OPTIONS: ITableGroupLinesOptions<Person> = {
  columns: COLUMNS,
  timeZone: 'UTC',
  locale: 'en-US',
  emptyLabel: '(empty)',
}

/** Intl puts thin and narrow no-break spaces in ranges and times. */
const plain = (text: string) => text.replace(/\s/g, ' ')

/** The lines as text: group rows indented by level with their count, rows by id. */
function outline(result: ITableGroupLines<Person>) {
  return result.lines.map(line => {
    if (line.kind === 'group') {
      return `${'  '.repeat(line.group.level - 1)}${plain(line.group.label)} (${line.group.count})`
    }
    if (line.kind === 'row') {
      return `#${line.row.id}`
    }

    if (line.kind === 'more') {
      return `…${line.group.id}`
    }

    return `#${line.rows.map(row => row.id).join('+')}`
  })
}

function group(rows: Person[], levels: ITableGroupLevel[], options: Partial<ITableGroupLinesOptions<Person>> = {}) {
  return tableGroupLines(rows, levels, { ...OPTIONS, ...options })
}

const column = (field: string) => COLUMNS.find(candidate => candidate.field === field)!

/** The label of `key` under `grouping`, with no parent. */
function label(by: string, key: string | number, options: { dataType?: DataType, locale?: string } = {}) {
  const { dataType = 'datetime', locale = 'en-US' } = options
  const grouping = tableResolveGrouping({ dataType }, by)!

  return plain(grouping.keyLabel!(key, { level: 1, count: 1, locale, column: { field: 'at', dataType } }))
}

function keyOf(by: string, value: unknown, options: { dataType?: DataType, timeZone?: string } = {}) {
  const dataType = options.dataType ?? 'datetime'
  const grouping = tableResolveGrouping({ dataType }, by)!

  return grouping.key(tableToGroupValue(value, tableGroupValueKind({ dataType }), options.timeZone ?? 'UTC'), {})
}

describe('tableGroupLines', () => {
  it('returns the rows as lines without levels', () => {
    const rows = [{ id: 1 }, { id: 2 }]
    const result = group(rows, [])
    expect(outline(result)).toEqual(['#1', '#2'])
    expect([...result.lineOfRow]).toEqual([0, 1])
    expect(result.groups).toEqual([])
  })

  it('groups one field twice, a month under its year without the year', () => {
    const rows: Person[] = [
      { id: 1, started: '2024-11-03T10:00:00Z' },
      { id: 2, started: '2023-12-31T08:00:00Z' },
      { id: 3, started: '2024-02-01T00:00:00Z' },
      { id: 4, started: '2024-11-20T10:00:00Z' },
    ]
    const result = group(rows, [
      { field: 'started', by: 'year', direction: 'desc' },
      { field: 'started', by: 'month', direction: 'desc' },
    ])
    expect(outline(result)).toEqual([
      '2024 (3)',
      '  November (2)',
      '#1',
      '#4',
      '  February (1)',
      '#3',
      '2023 (1)',
      '  December (1)',
      '#2',
    ])
    expect(result.groups.map(item => item.id)).toEqual([
      'started:year=2024',
      'started:year=2024/started:month=2024-11',
      'started:year=2024/started:month=2024-02',
      'started:year=2023',
      'started:year=2023/started:month=2023-12',
    ])
    expect(result.groups[1]).toMatchObject({
      level: 2,
      key: '2024-11',
      parentId: 'started:year=2024',
      path: [
        { field: 'started', by: 'year', key: '2024' },
        { field: 'started', by: 'month', key: '2024-11' },
      ],
    })
    expect(outline(group(rows, [{ field: 'started', by: 'month' }]))[0]).toBe('December 2023 (1)')
  })

  it('keeps the full label when the parent is another field or a finer grouping', () => {
    const rows: Person[] = [{ id: 1, started: '2024-11-03T10:00:00Z', department: 'Sales' }]
    expect(outline(group(rows, [{ field: 'department' }, { field: 'started', by: 'month' }]))[1]).toBe(
      '  November 2024 (1)',
    )
    expect(
      outline(
        group(rows, [
          { field: 'started', by: 'day' },
          { field: 'started', by: 'month' },
        ]),
      )[1],
    ).toBe('  November 2024 (1)')
  })

  it('puts the empty group (null, undefined, empty text) last in both directions', () => {
    const rows: Person[] = [
      { id: 1, department: null },
      { id: 2, department: 'Sales' },
      { id: 3 },
      { id: 4, department: '' },
      { id: 5, department: 'IT' },
    ]
    expect(outline(group(rows, [{ field: 'department' }]))).toEqual([
      'IT (1)',
      '#5',
      'Sales (1)',
      '#2',
      '(empty) (3)',
      '#1',
      '#3',
      '#4',
    ])
    const descending = group(rows, [{ field: 'department', direction: 'desc' }])
    expect(descending.groups.map(item => item.label)).toEqual(['Sales', 'IT', '(empty)'])
    expect(descending.groups[2]).toMatchObject({ key: null, id: 'department:value=' })
  })

  it('orders by count, then by key on ties, in either direction', () => {
    const rows: Person[] = ['B', 'A', 'C', 'C', 'B', 'D', 'C'].map((department, index) => ({ id: index, department }))
    const labels = (direction: 'asc' | 'desc') =>
      group(rows, [{ field: 'department', orderBy: 'count', direction }]).groups.map(item => item.label)
    expect(labels('desc')).toEqual(['C', 'B', 'A', 'D'])
    expect(labels('asc')).toEqual(['A', 'D', 'B', 'C'])
  })

  it("orders by a column's aggregate, groups without one last", () => {
    const rows: Person[] = [
      { id: 1, department: 'IT', salary: 100 },
      { id: 2, department: 'IT', salary: 50 },
      { id: 3, department: 'Sales', salary: 300 },
      { id: 4, department: 'HR', salary: null },
      { id: 5, department: 'Ops', salary: 150 },
    ]
    const labels = (direction: 'asc' | 'desc') =>
      group(rows, [{ field: 'department', orderBy: { field: 'salary' }, direction }]).groups.map(
        item => `${item.label}=${String(item.aggregates.salary)}`,
      )
    expect(labels('desc')).toEqual(['Sales=300', 'IT=150', 'Ops=150', 'HR=null'])
    expect(labels('asc')).toEqual(['IT=150', 'Ops=150', 'Sales=300', 'HR=null'])
  })

  it('sorts text keys by the locale, numbers by value', () => {
    const rows: Person[] = ['Zlín', 'Čechy', 'Cheb', 'Brno', 'Adam'].map((name, index) => ({ id: index, name }))
    const result = group(rows, [{ field: 'name', by: 'firstLetter' }], { locale: 'cs' })
    expect(result.groups.map(item => item.key)).toEqual(['A', 'B', 'C', 'Č', 'Z'])
    const numbers: Person[] = [10, 9, 100, -1].map((salary, index) => ({ id: index, salary }))
    expect(group(numbers, [{ field: 'salary' }]).groups.map(item => item.label)).toEqual(['-1', '9', '10', '100'])
  })

  it('gives stable, unique ids with encoded keys', () => {
    const rows: Person[] = [
      { id: 1, department: 'R&D/EU', name: 'a=b' },
      { id: 2, department: 'R&D', name: 'EU' },
      { id: 3, department: 'R&D', name: 'EU/x' },
    ]
    const levels: ITableGroupLevel[] = [{ field: 'department' }, { field: 'name' }]
    const ids = group(rows, levels).groups.map(item => item.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toContain('department:value=R%26D%2FEU/name:value=a%3Db')
    expect(
      group(rows.toReversed(), levels)
        .groups.map(item => item.id)
        .toSorted(),
    ).toEqual(ids.toSorted())
    expect(tableGroupId([{ field: 'a', by: 'value', key: null }])).toBe('a:value=')
  })

  it('hides the rows of a collapsed group and maps them to -1', () => {
    const rows: Person[] = [
      { id: 1, department: 'IT', started: '2024-01-01T00:00:00Z' },
      { id: 2, department: 'Sales', started: '2024-01-01T00:00:00Z' },
      { id: 3, department: 'IT', started: '2023-01-01T00:00:00Z' },
    ]
    const levels: ITableGroupLevel[] = [{ field: 'department' }, { field: 'started', by: 'year' }]
    const result = group(rows, levels, { collapsed: ['department:value=IT'] })
    expect(outline(result)).toEqual(['IT (2)', 'Sales (1)', '  2024 (1)', '#2'])
    expect([...result.lineOfRow]).toEqual([-1, 3, -1])
    // Collapsed groups' descendants are still listed, with their counts and aggregates.
    expect(result.groups.map(item => item.id)).toEqual([
      'department:value=IT',
      'department:value=IT/started:year=2023',
      'department:value=IT/started:year=2024',
      'department:value=Sales',
      'department:value=Sales/started:year=2024',
    ])
    const inner = group(rows, levels, { collapsed: new Set(['department:value=IT/started:year=2023']) })
    expect(outline(inner)).toEqual(['IT (2)', '  2023 (1)', '  2024 (1)', '#1', 'Sales (1)', '  2024 (1)', '#2'])
    expect([...inner.lineOfRow]).toEqual([3, 6, -1])
  })

  it('numbers the shown rows in line order and places each group among its siblings', () => {
    const rows: Person[] = [
      { id: 1, department: 'Sales', salary: 10 },
      { id: 2, department: 'IT', salary: 20 },
      { id: 3, department: 'Sales', salary: 30 },
      { id: 4, department: 'HR', salary: 40 },
    ]
    const levels: ITableGroupLevel[] = [{ field: 'department' }]
    const open = group(rows, levels)
    expect(outline(open)).toEqual(['HR (1)', '#4', 'IT (1)', '#2', 'Sales (2)', '#1', '#3'])
    // Row 4 (index 3) shows first, row 1 (index 0) third.
    expect([...open.rowPosition]).toEqual([2, 1, 3, 0])
    expect(open.siblings.get('department:value=IT')).toEqual({ position: 2, size: 3 })
    const collapsed = group(rows, levels, { collapsed: ['department:value=IT'] })
    expect([...collapsed.rowPosition]).toEqual([1, -1, 2, 0])
    const nested = group(rows, [...levels, { field: 'salary', by: 'band:25' }])
    expect(nested.siblings.get('department:value=Sales/salary:band:25=0')).toEqual({ position: 1, size: 2 })
    expect(nested.siblings.get('department:value=Sales/salary:band:25=25')).toEqual({ position: 2, size: 2 })
  })

  it("orders a leaf group's rows by compareRows, and the groups by their key", () => {
    const rows: Person[] = [
      { id: 1, department: 'IT', salary: 30 },
      { id: 2, department: 'HR', salary: 20 },
      { id: 3, department: 'IT', salary: 10 },
      { id: 4, department: 'IT', salary: 20 },
    ]
    const bySalary = (a: number, b: number) => Number(rows[a]!.salary) - Number(rows[b]!.salary)
    const result = group(rows, [{ field: 'department' }], { compareRows: bySalary })
    expect(outline(result)).toEqual(['HR (1)', '#2', 'IT (3)', '#3', '#4', '#1'])
    expect(result.groups[1]!.rows.map(row => row.id)).toEqual([3, 4, 1])
    expect([...result.rowPosition]).toEqual([3, 0, 1, 2])
  })

  it('chunks rows per line and restarts the chunks in every group', () => {
    const rows: Person[] = [1, 2, 3, 4, 5].map(id => ({ id, department: id < 4 ? 'A' : 'B' }))
    const result = group(rows, [{ field: 'department' }], { perLine: 2 })
    expect(outline(result)).toEqual(['A (3)', '#1+2', '#3', 'B (2)', '#4+5'])
    expect([...result.lineOfRow]).toEqual([1, 1, 2, 4, 4])
    expect(result.lines[1]).toMatchObject({ kind: 'cards', first: 0, indexes: [0, 1] })
  })

  it('drops invalid levels and reports the normalised ones', () => {
    expect(group([{ id: 1 }], [{ field: 'nope' }, { field: 'id', direction: 'desc' }]).levels).toEqual([
      { field: 'id', by: 'value', direction: 'desc', orderBy: 'key' },
    ])
  })
})

describe('partial and continued groups', () => {
  const rows: Person[] = [
    { id: 1, department: 'A', name: 'x' },
    { id: 2, department: 'A', name: 'y' },
    { id: 3, department: 'B', name: 'y' },
  ]
  const partial = (result: ITableGroupLines<Person>) =>
    result.groups.filter(item => item.partial).map(item => item.id)

  it('marks only the groups of the last row while every level is in the sort', () => {
    expect(partial(group(rows, [{ field: 'department' }, { field: 'name' }], { hasMore: true }))).toEqual([
      'department:value=B',
      'department:value=B/name:value=y',
    ])
    expect(partial(group(rows, [{ field: 'department' }], { hasMore: false }))).toEqual([])
  })

  it('marks every group when a level is not in the sort', () => {
    const levels: ITableGroupLevel[] = [{ field: 'department', orderBy: 'count' }, { field: 'name' }]
    expect(partial(group(rows, levels, { hasMore: true }))).toHaveLength(5)
    const cyclic = [{ id: 1, started: '2024-01-01T00:00:00Z' }]
    expect(partial(group(cyclic, [{ field: 'started', by: 'monthOfYear' }], { hasMore: true }))).toHaveLength(1)
    const conflicting: ITableGroupLevel[] = [
      { field: 'started', by: 'year', direction: 'desc' },
      { field: 'started', by: 'month', direction: 'asc' },
    ]
    expect(partial(group(cyclic, conflicting, { hasMore: true }))).toHaveLength(2)
  })

  it('keeps the empty groups partial, as a database sorts null and empty text apart', () => {
    // Postgres ascending: '' first, then the values, null last. A page that ends in B may still bring null rows,
    // and with them names of any key under the empty department.
    const page: Person[] = [
      { id: 1, department: '', name: 'x' },
      { id: 2, department: 'A', name: '' },
      { id: 3, department: 'A', name: 'x' },
      { id: 4, department: 'B', name: 'y' },
    ]
    expect(partial(group(page, [{ field: 'department' }, { field: 'name' }], { hasMore: true }))).toEqual([
      'department:value=B',
      'department:value=B/name:value=y',
      'department:value=',
      'department:value=/name:value=x',
    ])
  })

  it("takes the server's counts and aggregates, which clear partial", () => {
    const result = group(rows, [{ field: 'department' }], {
      hasMore: true,
      groups: [{ path: ['B'], count: 14, aggregates: [{ field: 'salary', value: 1000 }] }],
    })
    expect(result.groups[1]).toMatchObject({ count: 14, partial: false, aggregates: { salary: 1000 } })
    expect(result.groups[0]).toMatchObject({ count: 2, partial: false })
  })

  it('counts this page only without server groups when paginated', () => {
    const result = group(rows, [{ field: 'department' }], { page: 1, hasMore: true })
    expect(result.groups.map(item => [item.onPage, item.partial, item.continued])).toEqual([
      [true, false, false],
      [true, false, false],
    ])
  })

  it('marks the first groups continued on a later page when the server counts more', () => {
    const levels: ITableGroupLevel[] = [{ field: 'department' }, { field: 'name' }]
    const groups = [
      { path: ['A'], count: 5 },
      { path: ['A', 'x'], count: 3 },
      { path: ['B'], count: 1 },
    ]
    const result = group(rows, levels, { page: 2, groups })
    expect(result.groups.map(item => [item.id, item.continued, item.onPage, item.count])).toEqual([
      ['department:value=A', true, false, 5],
      ['department:value=A/name:value=x', true, false, 3],
      ['department:value=A/name:value=y', false, true, 1],
      ['department:value=B', false, false, 1],
      ['department:value=B/name:value=y', false, true, 1],
    ])
    expect(group(rows, levels, { page: 1, groups }).groups[0]!.continued).toBe(false)
  })
})

describe('date keys', () => {
  it('takes the day in the Table zone, not the runtime zone', () => {
    const instant = '2024-12-31T23:30:00Z'
    expect(keyOf('year', instant, { timeZone: 'Europe/Prague' })).toBe('2025')
    expect(keyOf('year', instant, { timeZone: 'America/New_York' })).toBe('2024')
    expect(keyOf('day', instant, { timeZone: 'Europe/Prague' })).toBe('2025-01-01')
    expect(keyOf('hour', instant, { timeZone: 'Asia/Kolkata' })).toBe('2025-01-01T05')
    expect(keyOf('day', '2024-06-01T00:30:00+02:00', { timeZone: 'UTC' })).toBe('2024-05-31')
    // A date column reads a calendar day as it is, in any zone.
    expect(keyOf('day', '2024-01-01', { dataType: 'date', timeZone: 'Pacific/Auckland' })).toBe('2024-01-01')
    const rows: Person[] = [{ id: 1, started: instant }]
    expect(group(rows, [{ field: 'started', by: 'year' }], { timeZone: 'Europe/Prague' }).groups[0]!.key).toBe('2025')
  })

  it('writes ISO keys for each part', () => {
    const at = '2024-11-04T13:20:00Z'
    expect(
      ['year', 'quarter', 'month', 'week', 'day', 'hour', 'quarterOfYear', 'monthOfYear', 'dayOfWeek'].map(by =>
        keyOf(by, at),
      ),
    ).toEqual(['2024', '2024-Q4', '2024-11', '2024-W45', '2024-11-04', '2024-11-04T13', 4, 11, 1])
    expect(keyOf('year', null)).toBeNull()
    expect(keyOf('year', 'not a date')).toBeNull()
    expect(keyOf('month', '2024-11', { dataType: 'yearMonth' })).toBe('2024-11')
  })

  it('keeps two instants apart when the zone repeats their wall clock', () => {
    // 2024-11-03 01:30 happens twice in New York: in EDT (05:30Z), then in EST (06:30Z).
    const rows: Person[] = [
      { id: 1, started: '2024-11-03T05:30:00Z' },
      { id: 2, started: '2024-11-03T06:30:00Z' },
      { id: 3, started: '2024-11-04T10:00:00Z' },
    ]
    const timeZone = 'America/New_York'
    const result = group(rows, [{ field: 'started' }], { timeZone })
    expect(result.groups.map(item => item.key)).toEqual([
      '2024-11-03T01:30:00-04:00',
      '2024-11-03T01:30:00-05:00',
      '2024-11-04T05:00:00',
    ])
    expect(result.groups.map(item => item.rows.map(row => row.id))).toEqual([[1], [2], [3]])
  })

  it('groups a yearMonth column by its month as it is', () => {
    expect(keyOf('value', '2024-11', { dataType: 'yearMonth' })).toBe('2024-11')
    expect(keyOf('value', '2024-11-20T10:00:00Z', { dataType: 'yearMonth' })).toBe('2024-11')
    expect(keyOf('year', '2024-11', { dataType: 'yearMonth' })).toBe('2024')
    expect(keyOf('quarterOfYear', '2024-11', { dataType: 'yearMonth' })).toBe(4)
  })

  it('numbers ISO weeks across year boundaries', () => {
    expect(keyOf('week', '2024-12-30', { dataType: 'date' })).toBe('2025-W01')
    expect(keyOf('week', '2021-01-03', { dataType: 'date' })).toBe('2020-W53')
    expect(keyOf('week', '2026-01-01', { dataType: 'date' })).toBe('2026-W01')
    expect(keyOf('week', '2027-01-01', { dataType: 'date' })).toBe('2026-W53')
  })

  it('labels with the locale, dropping the coarser ancestor of the same field', () => {
    expect(label('month', '2024-11')).toBe('November 2024')
    expect(label('month', '2024-11', { locale: 'cs' })).toBe('listopad 2024')
    expect(label('quarter', '2024-Q4')).toBe('Q4 2024')
    expect(label('week', '2024-W46')).toBe('Nov 11 – 17, 2024')
    expect(label('day', '2024-11-04')).toBe('November 4, 2024')
    expect(label('hour', '2024-11-04T13')).toBe('Nov 4, 2024, 1 PM')
    expect(label('monthOfYear', 11)).toBe('November')
    expect(label('monthOfYear', 11, { locale: 'cs' })).toBe('listopad')
    expect(label('dayOfWeek', 1)).toBe('Monday')
    expect(label('quarterOfYear', 3)).toBe('Q3')

    const rows: Person[] = [{ id: 1, started: '2024-11-04T13:20:00Z' }]
    const nested = (levels: ITableGroupLevel[]) => plain(group(rows, levels).groups.at(-1)!.label)
    expect(
      nested([
        { field: 'started', by: 'year' },
        { field: 'started', by: 'quarter' },
      ]),
    ).toBe('Q4')
    expect(
      nested([
        { field: 'started', by: 'year' },
        { field: 'started', by: 'week' },
      ]),
    ).toBe('Nov 4 – 10')
    expect(
      nested([
        { field: 'started', by: 'year' },
        { field: 'started', by: 'day' },
      ]),
    ).toBe('November 4')
    expect(
      nested([
        { field: 'started', by: 'month' },
        { field: 'started', by: 'day' },
      ]),
    ).toBe('Mon, Nov 4')
    expect(
      nested([
        { field: 'started', by: 'day' },
        { field: 'started', by: 'hour' },
      ]),
    ).toBe('1 PM')
    // The finest coarser ancestor decides: day under year › month.
    expect(
      nested([
        { field: 'started', by: 'year' },
        { field: 'started', by: 'month' },
        { field: 'started', by: 'day' },
      ]),
    ).toBe('Mon, Nov 4')
  })

  it('takes month keys in the Table zone', () => {
    const rows: Person[] = [
      { id: 1, started: '2024-10-31T23:30:00Z' }, // November 1 in Prague
      { id: 2, started: '2024-11-30T23:30:00Z' }, // December 1 in Prague
      { id: 3, started: '2024-11-15T12:00:00Z' },
    ]
    const prague = group(rows, [{ field: 'started', by: 'month' }], { timeZone: 'Europe/Prague' })
    expect(prague.groups.map(item => item.key)).toEqual(['2024-11', '2024-12'])
  })
})

describe('number bands', () => {
  it('bands by width, negative values downwards', () => {
    expect([45_000, 40_000, 49_999.5, 0, -5, -10, -10.5].map(value => tableBandStart(value, 10_000))).toEqual([
      40_000,
      40_000,
      40_000,
      0,
      -10_000,
      -10_000,
      -10_000,
    ])
    expect([-5, -10, -10.5, 9.99].map(value => tableBandStart(value, 10))).toEqual([-10, -10, -20, 0])
    expect([0.3, 0.35, 0.7, -0.05].map(value => tableBandStart(value, 0.1))).toEqual([0.3, 0.3, 0.7, -0.1])
  })

  it('puts a value near an edge in the band whose filter finds it', () => {
    expect(
      [0.6999999999, 0.7, 0.30000000000000004, -0.3, -0.30000000001].map(value => tableBandStart(value, 0.1)),
    ).toEqual([0.6, 0.7, 0.3, -0.3, -0.4])
    expect([3e-7, 2.5e-7].map(value => tableBandStart(value, 1e-7))).toEqual([3e-7, 2e-7])
  })

  it('labels and filters width bands', () => {
    expect(label('band:10000', 40_000, { dataType: 'number' })).toBe('40,000–49,999')
    expect(label('band:10', -10, { dataType: 'number' })).toBe('-10–-1')
    expect(label('band:0.1', 0.3, { dataType: 'number' })).toBe('0.3–0.4')
    const rows: Person[] = [39_999, 40_000, 49_999, 50_000, null].map((salary, id) => ({ id, salary }))
    const result = group(rows, [{ field: 'salary', by: 'band:10000', direction: 'desc' }])
    expect(result.groups.map(item => item.label)).toEqual([
      '50,000–59,999',
      '40,000–49,999',
      '30,000–39,999',
      '(empty)',
    ])
  })

  it('bands by edges, with or without labels', () => {
    const bands = tableGroupings.bands({ edges: [5000, 0, 1000] })
    expect([-1, 0, 999, 1000, 5000, '20', null].map(value => bands.key(value, {}))).toEqual([0, 1, 1, 2, 3, 1, null])
    const salary: ITableGroupColumn<Person> = {
      field: 'salary',
      dataType: 'number',
      groupings: defaults => [...defaults, bands],
    }
    const ctx = { level: 1, count: 1, locale: 'en-US', column: salary }
    expect([0, 1, 2, 3].map(key => bands.keyLabel!(key, ctx as never))).toEqual([
      '< 0',
      '0–1,000',
      '1,000–5,000',
      '≥ 5,000',
    ])
    const named = tableGroupings.bands({ edges: [0, 1000], labels: ['debt', 'small', 'large'], id: 'size' })
    expect(named.id).toBe('size')
    expect(named.keyLabel!(2, ctx as never)).toBe('large')
    const rows: Person[] = [-5, 0, 999, 1000, 6000].map((value, id) => ({ id, salary: value }))
    const columns = COLUMNS.map(item => (item.field === 'salary' ? salary : item))
    expect(group(rows, [{ field: 'salary', by: 'bands' }], { columns }).groups.map(item => item.count)).toEqual([
      1,
      2,
      1,
      1,
    ])
  })

  it('bands of a width from a start: edges at start + n × width, one canonical id, filters on the same edges', () => {
    const bands = tableGroupings.bands(25_000, 10_000)
    expect(bands.id).toBe('band:25000:10000')
    expect([9_999, 10_000, 34_999, 35_000, -15_001, null].map(value => bands.key(value, {}))).toEqual([
      -15_000,
      10_000,
      10_000,
      35_000,
      -40_000,
      null,
    ])
    // A start past one width is the same bands; a start on a multiple is no offset at all.
    expect(tableGroupings.bands(25_000, 35_000).id).toBe('band:25000:10000')
    expect(tableGroupings.bands(25_000, 50_000).id).toBe('band:25000')
    expect(tableGroupings.bands(0.5, 0.1).key(0.65, {})).toBe(0.6)
    const salary = column('salary')
    expect(tableResolveGrouping(salary, 'band:25000:10000')?.id).toBe('band:25000:10000')
    expect(tableResolveGrouping(salary, 'band:25000:35000')?.id).toBe('band:25000:10000')
    expect(tableResolveGrouping(salary, 'band:25000:x')).toBeUndefined()
    const ctx = { level: 1, count: 1, locale: 'en-US', column: salary }
    expect(bands.keyLabel!(10_000, ctx as never)).toBe('10,000–34,999')
  })

  it('refuses a width that is not positive', () => {
    expect(() => tableGroupings.bands(0)).toThrow(RangeError)
    expect(tableResolveGrouping({ dataType: 'number' }, 'band:-5')).toBeUndefined()
    expect(tableResolveGrouping({ dataType: 'number' }, 'band:abc')).toBeUndefined()
    expect(tableResolveGrouping({ dataType: 'string' }, 'band:10')).toBeUndefined()
  })
})

describe('first letter, value and custom groupings', () => {
  it('takes the first letter with its diacritics', () => {
    const key = (value: unknown) => tableGroupings.firstLetter.key(value, {})
    expect(['čaj', 'Čechy', '  émile', 'zoe', '1abc', '', '   ', null, 42].map(key)).toEqual([
      'Č',
      'Č',
      'É',
      'Z',
      '1',
      null,
      null,
      null,
      '4',
    ])
  })

  it("labels a value with the column's format, numbers with the locale", () => {
    const columns = COLUMNS.map(item =>
      item.field === 'department'
        ? { ...item, format: (_row: Person, value: unknown) => `Dept ${String(value)}` }
        : item,
    )
    const rows: Person[] = [{ id: 1, department: 'IT', salary: 1234.5 }]
    expect(group(rows, [{ field: 'department' }], { columns }).groups[0]!.label).toBe('Dept IT')
    expect(group(rows, [{ field: 'salary' }]).groups[0]!.label).toBe('1,234.5')
    expect(group(rows, [{ field: 'salary' }], { locale: 'cs' }).groups[0]!.label).toBe('1 234,5')
  })

  it('groups by a custom key and label', () => {
    const seniority = tableGroupings.custom<Person>({
      id: 'seniority',
      label: 'Seniority',
      key: value => (Number(value) > 5 ? 'senior' : 'junior'),
      keyLabel: (key, ctx) => `${String(key).toUpperCase()} · ${ctx.count}`,
    })
    const columns = COLUMNS.map(item => (item.field === 'id' ? { ...item, groupings: [seniority] } : item))
    const rows: Person[] = [3, 7, 9].map(id => ({ id }))
    const result = group(rows, [{ field: 'id', by: 'seniority' }], { columns })
    expect(outline(result)).toEqual(['JUNIOR · 1 (1)', '#3', 'SENIOR · 2 (2)', '#7', '#9'])
    // A list replaces the defaults: `value` is not offered any more.
    expect(group(rows, [{ field: 'id' }], { columns }).levels).toEqual([])
  })
})

describe('default groupings', () => {
  const ids = (dataType?: DataType) => tableDefaultGroupings({ dataType }).map(grouping => grouping.id)

  it('follows the data type', () => {
    expect(ids()).toEqual(['value', 'firstLetter'])
    expect(ids('number')).toEqual(['value'])
    expect(ids('boolean')).toEqual(['value'])
    expect(ids('date')).toEqual([
      'value',
      'year',
      'quarter',
      'month',
      'week',
      'day',
      'quarterOfYear',
      'monthOfYear',
      'dayOfWeek',
    ])
    expect(ids('datetime')).toContain('hour')
    expect(ids('timestamp')).toContain('hour')
    expect(ids('yearMonth')).toEqual(['value', 'year', 'quarter', 'month', 'quarterOfYear', 'monthOfYear'])
  })

  it('takes a list as is and lets a function edit the defaults', () => {
    const list = [tableGroupings.firstLetter]
    expect(tableDefaultGroupings({ dataType: 'number', groupings: list })).toBe(list)
    const edited = tableDefaultGroupings({
      dataType: 'date',
      groupings: defaults => defaults.filter(grouping => grouping.id === 'year'),
    })
    expect(edited.map(grouping => grouping.id)).toEqual(['year'])
    expect(tableGroupings.date({ only: ['month', 'year'] }).map(grouping => grouping.id)).toEqual(['year', 'month'])
  })
})

describe('tableNormalizeGroupLevels', () => {
  it('drops unknown fields and groupings, duplicates and levels past the maximum', () => {
    const { levels, issues } = tableNormalizeGroupLevels(
      [
        { field: 'missing' },
        { field: 'salary', by: 'firstLetter' },
        { field: 'started', by: 'year', direction: 'up' as never },
        { field: 'started', by: 'year', direction: 'desc' },
        { field: 'salary', by: 'band:1e3', orderBy: { field: 'name' } },
        { field: 'department', orderBy: 'count' },
        { field: 'name' },
      ],
      COLUMNS,
    )
    expect(levels).toEqual([
      { field: 'started', by: 'year', direction: 'asc', orderBy: 'key' },
      { field: 'salary', by: 'band:1000', direction: 'asc', orderBy: 'key' },
      { field: 'department', by: 'value', direction: 'asc', orderBy: 'count' },
    ])
    expect(issues.map(issue => `${issue.level.field}:${issue.reason}`)).toEqual([
      'missing:unknown-field',
      'salary:unknown-by',
      'started:duplicate',
      'salary:unknown-order',
      'name:max-levels',
    ])
    expect(tableNormalizeGroupLevels([{ field: 'name' }, { field: 'id' }], COLUMNS, { maxLevels: 1 }).levels).toHaveLength(1)
    expect(
      tableNormalizeGroupLevels([{ field: 'department', orderBy: { field: 'salary' } }], COLUMNS).levels[0]!.orderBy,
    ).toEqual({ field: 'salary' })
  })
})

describe('aggregates', () => {
  const rows: Person[] = [
    { id: 1, salary: 10, hired: '2024-03-01' },
    { id: 2, salary: null, hired: null },
    { id: 3, salary: '30', hired: '2023-01-15' },
    { id: 4, salary: 20, hired: '2025-07-01' },
  ]
  const aggregate = (summary: string, items = rows, field = 'salary') =>
    tableComputeAggregate(items, { field, aggregate: summary as never })

  it('computes each summary over the numbers, skipping empty values', () => {
    expect(['COUNT', 'SUM', 'AVERAGE', 'MEDIAN', 'MIN', 'MAX'].map(summary => aggregate(summary))).toEqual([
      4,
      60,
      20,
      20,
      10,
      '30',
    ])
    expect(aggregate('MEDIAN', rows.slice(0, 2))).toBe(10)
    expect(aggregate('MEDIAN', [...rows, { id: 5, salary: 40 }])).toBe(25)
  })

  it('orders dates for MIN and MAX', () => {
    expect(aggregate('MIN', rows, 'hired')).toBe('2023-01-15')
    expect(aggregate('MAX', rows, 'hired')).toBe('2025-07-01')
  })

  it('orders date-time text by its instant for MIN and MAX', () => {
    const times: Person[] = [
      { id: 1, started: '2024-11-04T23:00:00-05:00' },
      { id: 2, started: '2024-11-05T01:00:00Z' },
      { id: 3, started: '2024-11-05T01:00:00.5Z' },
    ]
    expect(aggregate('MIN', times, 'started')).toBe('2024-11-05T01:00:00Z')
    expect(aggregate('MAX', times, 'started')).toBe('2024-11-04T23:00:00-05:00')
  })

  it('is null without values, COUNT is 0', () => {
    const empty = [{ id: 1, salary: null }]
    expect(['COUNT', 'SUM', 'AVERAGE', 'MEDIAN', 'MIN', 'MAX'].map(summary => aggregate(summary, empty))).toEqual([
      1,
      null,
      null,
      null,
      null,
      null,
    ])
    expect(aggregate('COUNT', [])).toBe(0)
    expect(aggregate('SUM', [])).toBeNull()
    expect(tableComputeAggregate(rows, { field: 'salary' })).toBeUndefined()
  })

  it('takes the object form and a function', () => {
    expect(tableComputeAggregate(rows, { field: 'salary', aggregate: { summary: 'AVERAGE', label: 'avg' } })).toBe(20)
    expect(
      tableComputeAggregate(rows, {
        field: 'salary',
        aggregate: { summary: (items, target) => `${items.length}:${target.field}` },
      }),
    ).toBe('4:salary')
  })

  it('fills every aggregated column of each group', () => {
    const result = group(rows, [{ field: 'hired', by: 'year' }])
    expect(result.groups.map(item => [item.label, item.aggregates])).toEqual([
      ['2023', { salary: 30 }],
      ['2024', { salary: 10 }],
      ['2025', { salary: 20 }],
      ['(empty)', { salary: null }],
    ])
  })
})

describe('group sort items', () => {
  it('adds the monotonic, key-ordered levels, once per field', () => {
    const levels: ITableGroupLevel[] = [
      { field: 'started', by: 'year', direction: 'desc' },
      { field: 'started', by: 'month', direction: 'desc' },
      { field: 'department', orderBy: 'count' },
      { field: 'name', by: 'firstLetter' },
    ]
    expect(tableGroupSortItems(levels, COLUMNS, { maxLevels: 4 })).toEqual([
      { field: 'started', direction: 'desc', filterField: 'startedAt' },
      { field: 'name', direction: 'asc' },
    ])
    expect(tableGroupLevelsSorted(levels, COLUMNS, { maxLevels: 4 })).toBe(false)
    expect(tableGroupLevelsSorted(levels.slice(0, 2), COLUMNS)).toBe(true)
    expect(tableGroupSortItems([{ field: 'started', by: 'dayOfWeek' }], COLUMNS)).toEqual([])
    expect(tableGroupSortItems([{ field: 'salary', by: 'band:100' }], COLUMNS)).toEqual([
      { field: 'salary', direction: 'asc' },
    ])
    expect(tableGroupSortItems([], COLUMNS)).toEqual([])
  })

  it('puts the levels before the column sort', () => {
    expect(
      tableMergeGroupSort(
        [{ field: 'started', direction: 'desc' }],
        [
          { field: 'name', direction: 'asc' },
          { field: 'started', direction: 'asc' },
        ],
      ),
    ).toEqual([
      { field: 'started', direction: 'desc' },
      { field: 'name', direction: 'asc' },
    ])
  })
})

describe('group URL codec', () => {
  const sample: ITableGroupLevel[] = [
    { field: 'started', by: 'year', direction: 'desc' },
    { field: 'started', by: 'month', direction: 'desc' },
    { field: 'department', direction: 'asc', orderBy: 'count' },
  ]

  it('writes field[:by].direction[@order], by left out for value', () => {
    expect(tableSerializeGroupBy(sample)).toBe('(started:year.desc,started:month.desc,department.asc@count)')
    expect(tableSerializeGroupBy([{ field: 'salary', by: 'band:0.5', orderBy: { field: 'pay.total' } }])).toBe(
      '(salary:band:0.5.asc@pay.total)',
    )
    expect(tableSerializeGroupBy([])).toBe('')
    expect(tableSerializeGroupBy(undefined)).toBe('')
  })

  it('reads what it writes', () => {
    expect(tableParseGroupBy('(started:year.desc,started:month.desc,department.asc@count)')).toEqual([
      { field: 'started', by: 'year', direction: 'desc', orderBy: 'key' },
      { field: 'started', by: 'month', direction: 'desc', orderBy: 'key' },
      { field: 'department', by: 'value', direction: 'asc', orderBy: 'count' },
    ])
    const odd: ITableGroupLevel[] = [
      { field: 'a,b(c)@d:e.f', by: 'x,(y)@z%', direction: 'desc', orderBy: { field: 'g@h,i' } },
      { field: 'customer.name', by: 'value', direction: 'asc', orderBy: 'key' },
      { field: 'salary', by: 'band:0.5', direction: 'asc', orderBy: { field: 'pay.total' } },
    ]
    expect(tableParseGroupBy(tableSerializeGroupBy(odd))).toEqual(odd)
    const text = tableSerializeGroupBy(odd)
    expect(tableSerializeGroupBy(tableParseGroupBy(text))).toBe(text)
    expect(tableParseGroupBy(new URLSearchParams(`group=${encodeURIComponent(text)}`).get('group'))).toEqual(odd)
  })

  it('skips garbage and keeps the valid parts', () => {
    expect(tableParseGroupBy(null)).toEqual([])
    expect(tableParseGroupBy('')).toEqual([])
    expect(tableParseGroupBy('((')).toEqual([])
    expect(tableParseGroupBy(',,,')).toEqual([])
    expect(tableParseGroupBy('x')).toEqual([])
    expect(tableParseGroupBy('(a.up,.asc,:year.asc,@@@.asc,a%E0%A4%A.asc,b.asc@%ZZ,name.desc)')).toEqual([
      { field: 'name', by: 'value', direction: 'desc', orderBy: 'key' },
    ])
    // What it writes for loose stored state, it reads back as tableNormalizeGroupLevels would.
    expect(tableSerializeGroupBy([{ field: 'a', direction: 'DESC' as never, orderBy: {} as never }])).toBe('(a.asc)')
    expect(tableParseGroupBy('a:.asc@key')).toEqual([{ field: 'a', by: 'value', direction: 'asc', orderBy: 'key' }])
  })
})

describe('tableDefaultCollapsedGroups', () => {
  const groups = [
    { id: 'a', level: 1 },
    { id: 'a/b', level: 2 },
    { id: 'c', level: 1 },
  ]

  it('collapses only the groups not seen yet, by defaultExpanded', () => {
    expect(tableDefaultCollapsedGroups(groups, { seen: new Set() })).toEqual([])
    expect(tableDefaultCollapsedGroups(groups, { seen: new Set(['a']), defaultExpanded: false })).toEqual(['a/b', 'c'])
    expect(tableDefaultCollapsedGroups(groups, { seen: new Set(), defaultExpanded: 1 })).toEqual(['a/b'])
  })
})
