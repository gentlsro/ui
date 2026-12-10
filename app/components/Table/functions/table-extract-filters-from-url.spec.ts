import { describe, expect, it, vi } from 'vitest'

import { tableExtractFiltersFromUrl } from './table-extract-filters-from-url'
import { tableSerializeFilters } from './table-serialize-filters'

function parse(qb: string) {
  const searchParams = new URLSearchParams({ qb })

  return tableExtractFiltersFromUrl({ searchParams }).queryBuilder as any[]
}

function item(value: unknown, comparator = 'eq') {
  return { field: 'name', comparator, value }
}

describe('tableExtractFiltersFromUrl', () => {
  it.each([
    'Smith, John',
    'a(b',
    'x)',
    'a]b',
    'a]',
    ']',
    ']]',
    '[x]',
    'a],[b',
    'x].[eq].[y',
  ])('reads back the value %j', value => {
    const qb = tableSerializeFilters([item(value), item('z')] as any[])

    expect(parse(qb).map(row => row.value)).toEqual([value, 'z'])
  })

  it('writes a ] in a value doubled', () => {
    expect(tableSerializeFilters([item('a]')] as any[])).toBe('[name].[eq].[a]]]')
    expect(parse('[name].[eq].[a]]],[name].[is.$empty]').map(row => row.value))
      .toEqual(['a]', undefined])
  })

  it('reads back list values and values inside a group', () => {
    const rows = [
      {
        isGroup: true,
        condition: 'OR',
        children: [item('a]'), item('b)'), item(['c]', 'd,e', 'f)'], 'in')],
      },
      item('z'),
    ] as any[]
    const [group, sibling] = parse(tableSerializeFilters(rows))

    expect(group.children.map((row: any) => row.value))
      .toEqual(['a]', 'b)', ['c]', 'd,e', 'f)']])
    expect(sibling).toMatchObject({ value: 'z', path: '1' })
  })

  it('reads back negated groups', () => {
    const qb = 'not_and([a].[eq].[1],not_or([b].[eq].[2],and([c].[eq].[3]))),[d].[eq].[4]'
    const [root, sibling] = parse(qb)

    expect(root.condition).toBe('NOT_AND')
    expect(root.children[1].condition).toBe('NOT_OR')
    expect(root.children[1].children[1]).toMatchObject({
      condition: 'AND',
      path: '0.children.1.children.1',
    })
    expect(sibling).toMatchObject({ value: '4', path: '1' })
    expect(tableSerializeFilters(parse(qb))).toBe(qb)
  })

  it('skips a filter with an unknown comparator and keeps the others', () => {
    const qb = 'and([a].[bogus].[1],[b].[eq].[2]),[c].[eq].[3]'

    expect(tableSerializeFilters(parse(qb))).toBe('and([b].[eq].[2]),[c].[eq].[3]')
  })

  it('keeps an unclosed group', () => {
    expect(tableSerializeFilters(parse('not_or([a].[eq].[1]'))).toBe('not_or([a].[eq].[1])')
  })

  it('reads a value cut off by the end of the string as no value', () => {
    expect(parse('[a].[eq].[1],[b].[eq].[An').map(row => row.value)).toEqual(['1', undefined])
  })

  it('keeps the filters after a stray parenthesis', () => {
    expect(parse('[a].[eq].[1]),[b].[eq].[2]').map(row => row.value)).toEqual(['1', '2'])
  })

  it('leaves out groups whose filters have no value', () => {
    const rows = [
      { isGroup: true, condition: 'NOT_AND', children: [item(null)] },
      { isGroup: true, condition: 'OR', children: [{ isGroup: true, condition: 'NOT_OR', children: [] }] },
      item('z'),
    ] as any[]

    expect(tableSerializeFilters(rows)).toBe('[name].[eq].[z]')
  })

  it.each([
    'and(',
    'not_and(((',
    ']],[',
    'or',
    '[a]',
  ])('does not throw on malformed input #%#', qb => {
    expect(Array.isArray(parse(qb))).toBe(true)
  })

  it('ignores a string nested deep enough to overflow the stack', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    expect(parse('and('.repeat(20000))).toEqual([])
    expect(warn).toHaveBeenCalledOnce()

    warn.mockRestore()
  })
})
