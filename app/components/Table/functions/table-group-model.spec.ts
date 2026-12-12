import type { ExtendedDataType as DataType } from '$dataType'
import { describe, expect, it } from 'vitest'

import { tableComputeAggregate } from './table-group-aggregate'
import { tableBandStart } from './table-group-bands'
import { tableParseGroupBy, tableSerializeGroupBy } from './table-group-codec'
import { tableGroupId } from './table-group-key'
import {
  tableDefaultCollapsedGroups,
} from './table-group-levels'
import { tableGroupLines } from './table-group-model'
import type { ITableGroupLines, ITableGroupLinesOptions } from './table-group-model'
import { tableGroupValueKind, tableToGroupValue } from './table-group-value'
import { tableResolveGrouping } from './table-groupings'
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

function keyOf(by: string, value: unknown, options: { dataType?: DataType, timeZone?: string } = {}) {
  const dataType = options.dataType ?? 'datetime'
  const grouping = tableResolveGrouping({ dataType }, by)!

  return grouping.key(tableToGroupValue(value, tableGroupValueKind({ dataType }), options.timeZone ?? 'UTC'), {})
}

describe('tableGroupLines', () => {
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
})

describe('partial and continued groups', () => {
  const rows: Person[] = [
    { id: 1, department: 'A', name: 'x' },
    { id: 2, department: 'A', name: 'y' },
    { id: 3, department: 'B', name: 'y' },
  ]

  it("takes the server's counts and aggregates, which clear partial", () => {
    const result = group(rows, [{ field: 'department' }], {
      hasMore: true,
      groups: [{ path: ['B'], count: 14, aggregates: [{ field: 'salary', value: 1000 }] }],
    })
    expect(result.groups[1]).toMatchObject({ count: 14, partial: false, aggregates: { salary: 1000 } })
    expect(result.groups[0]).toMatchObject({ count: 2, partial: false })
  })
})

describe('date keys', () => {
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

  it('numbers ISO weeks across year boundaries', () => {
    expect(keyOf('week', '2024-12-30', { dataType: 'date' })).toBe('2025-W01')
    expect(keyOf('week', '2021-01-03', { dataType: 'date' })).toBe('2020-W53')
    expect(keyOf('week', '2026-01-01', { dataType: 'date' })).toBe('2026-W01')
    expect(keyOf('week', '2027-01-01', { dataType: 'date' })).toBe('2026-W53')
  })
})

describe('number bands', () => {
  it('puts a value near an edge in the band whose filter finds it', () => {
    expect(
      [0.6999999999, 0.7, 0.30000000000000004, -0.3, -0.30000000001].map(value => tableBandStart(value, 0.1)),
    ).toEqual([0.6, 0.7, 0.3, -0.3, -0.4])
    expect([3e-7, 2.5e-7].map(value => tableBandStart(value, 1e-7))).toEqual([3e-7, 2e-7])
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
})

describe('group URL codec', () => {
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
