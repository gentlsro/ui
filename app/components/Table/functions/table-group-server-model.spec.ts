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
})
