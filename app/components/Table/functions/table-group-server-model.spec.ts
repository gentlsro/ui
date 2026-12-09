import { describe, expect, it } from 'vitest'

import type { ITableGroupLine, ITableGroupLinesOptions } from './table-group-model'
import { tableServerGroupLines, tableServerGroupRows } from './table-group-server-model'
import type { ITableServerGroupTree } from './table-group-server-model'
import type { ITableGroupColumn, ITableGroupLevel } from '../types/table-group.type'

type Person = { id: number, department: string, city: string, salary: number }

const COLUMNS: ITableGroupColumn<Person>[] = [
  { field: 'department' },
  { field: 'city' },
  { field: 'salary', dataType: 'number', aggregate: 'SUM' },
]
const ONE: Required<ITableGroupLevel>[] = [{ field: 'department', by: 'value', direction: 'asc', orderBy: 'key' }]
const TWO: Required<ITableGroupLevel>[] = [...ONE, { field: 'city', by: 'value', direction: 'asc', orderBy: 'key' }]

function options(levels: Required<ITableGroupLevel>[], collapsed: string[] = []) {
  return ({
    columns: COLUMNS,
    timeZone: 'UTC',
    emptyLabel: '(empty)',
    levels,
    collapsed,
  }) satisfies ITableGroupLinesOptions<Person> & {
    levels: Required<ITableGroupLevel>[]
  }
}

function tree(parts: Partial<ITableServerGroupTree<Person>>): ITableServerGroupTree<Person> {
  return {
    roots: [],
    children: new Map(),
    rows: new Map(),
    hasMore: new Set(),
    failed: new Set(),
    pending: new Set(),
    ...parts,
  }
}

const person = (id: number, department: string, city = 'Praha'): Person => ({ id, department, city, salary: 100 })

/** A line as short text: `g:<id>`, `r:<row id>`, `m:<group id>:<status>:<left>`. */
function describeLine(line: ITableGroupLine<Person>) {
  if (line.kind === 'group') {
    return `g:${line.group.id}`
  }
  if (line.kind === 'more') {
    return `m:${line.group.id}:${line.status}${line.left == null ? '' : `:${line.left}`}`
  }

  return line.kind === 'row' ? `r:${line.row.id}` : `c:${line.rows.map(row => row.id).join(',')}`
}

function build(input: ITableServerGroupTree<Person>, levels: Required<ITableGroupLevel>[], collapsed?: string[]) {
  const loaded = tableServerGroupRows(input, levels)

  return { loaded, result: tableServerGroupLines(loaded, input, options(levels, collapsed)) }
}

describe('tableServerGroupLines', () => {
  it('keeps the server order and its counts and aggregates; an open group without rows is loading', () => {
    const input = tree({
      roots: [
        { path: ['Sales'], count: 3, aggregates: [{ field: 'salary', value: 900 }] },
        { path: ['Finance'], count: 1 },
      ],
    })
    const { result } = build(input, ONE)
    expect(result.lines.map(describeLine)).toEqual([
      'g:department:value=Sales',
      'm:department:value=Sales:loading',
      'g:department:value=Finance',
      'm:department:value=Finance:loading',
    ])
    const sales = result.groups[0]!
    expect(sales).toMatchObject({ count: 3, partial: false, aggregates: { salary: 900 }, label: 'Sales', rows: [] })
    expect(result.siblings.get(sales.id)).toEqual({ position: 1, size: 2 })
  })

  it('shows a slice of rows, then "more" with the rows left; collapsed groups show nothing under them', () => {
    const input = tree({
      roots: [
        { path: ['Sales'], count: 5 },
        { path: ['Finance'], count: 1 },
      ],
      rows: new Map([
        ['department:value=Sales', [person(1, 'Sales'), person(2, 'Sales')]],
        ['department:value=Finance', [person(3, 'Finance')]],
      ]),
      hasMore: new Set(['department:value=Sales']),
    })
    const { loaded, result } = build(input, ONE, ['department:value=Finance'])
    expect(loaded.rows.map(row => row.id)).toEqual([1, 2, 3])
    expect(result.lines.map(describeLine)).toEqual([
      'g:department:value=Sales',
      'r:1',
      'r:2',
      'm:department:value=Sales:more:3',
      'g:department:value=Finance',
    ])
    expect([...result.lineOfRow]).toEqual([1, 2, -1])
    expect([...result.rowPosition]).toEqual([0, 1, -1])
    expect(result.groups[1]!.rows.map(row => row.id)).toEqual([3])
  })

  it('nests loaded children (a child result may hold only its own key) and loads the others', () => {
    const input = tree({
      roots: [
        { path: ['Sales'], count: 2 },
        { path: ['Finance'], count: 1 },
      ],
      children: new Map([
        [
          'department:value=Sales',
          [
            { path: ['Brno'], count: 1 },
            { path: ['Sales', 'Praha'], count: 1 },
          ],
        ],
      ]),
      rows: new Map([['department:value=Sales/city:value=Brno', [person(1, 'Sales', 'Brno')]]]),
    })
    const { result } = build(input, TWO, ['department:value=Sales/city:value=Praha'])
    expect(result.lines.map(describeLine)).toEqual([
      'g:department:value=Sales',
      'g:department:value=Sales/city:value=Brno',
      'r:1',
      'g:department:value=Sales/city:value=Praha',
      'g:department:value=Finance',
      'm:department:value=Finance:loading',
    ])
    const brno = result.groups.find(group => group.key === 'Brno')!
    expect(brno).toMatchObject({ level: 2, parentId: 'department:value=Sales', count: 1 })
    // The parent's rows are its loaded descendants'.
    expect(result.groups[0]!.rows.map(row => row.id)).toEqual([1])
  })

  it('drops a child of another group, a duplicate and a path of the wrong length', () => {
    const input = tree({
      roots: [
        { path: ['Sales'], count: 2 },
        { path: ['Sales'], count: 9 },
        { path: ['Sales', 'Brno'], count: 1 },
      ],
      children: new Map([['department:value=Sales', [{ path: ['Finance', 'Brno'], count: 1 }]]]),
    })
    const { result } = build(input, TWO)
    expect(result.groups.map(group => group.id)).toEqual(['department:value=Sales'])
    expect(result.groups[0]!.count).toBe(2)
  })

  it('marks a failed load and a reload in flight', () => {
    const input = tree({
      roots: [
        { path: ['Sales'], count: 3 },
        { path: ['Finance'], count: 2 },
      ],
      rows: new Map([['department:value=Finance', [person(1, 'Finance')]]]),
      failed: new Set(['department:value=Sales', 'department:value=Finance']),
      pending: new Set(['department:value=Finance']),
    })
    const { result } = build(input, ONE)
    expect(result.lines.map(describeLine)).toEqual([
      'g:department:value=Sales',
      'm:department:value=Sales:error',
      'g:department:value=Finance',
      'r:1',
      'm:department:value=Finance:loading:1',
    ])
  })

  it('keeps loaded children shown after their reload failed, with Retry under them', () => {
    const input = tree({
      roots: [{ path: ['Sales'], count: 2 }],
      children: new Map([['department:value=Sales', [{ path: ['Brno'], count: 2 }]]]),
      failed: new Set(['department:value=Sales']),
    })
    const { result } = build(input, TWO, ['department:value=Sales/city:value=Brno'])
    expect(result.lines.map(describeLine)).toEqual([
      'g:department:value=Sales',
      'g:department:value=Sales/city:value=Brno',
      'm:department:value=Sales:error',
    ])
  })

  it('labels the empty group and gives null keys to its path', () => {
    const input = tree({ roots: [{ path: [null], count: 4 }] })
    const { result } = build(input, ONE)
    expect(result.groups[0]).toMatchObject({ key: null, label: '(empty)', id: 'department:value=' })
  })
})
