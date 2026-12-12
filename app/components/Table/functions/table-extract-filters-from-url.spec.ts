import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { ComparatorEnum } from '$comparatorEnum'
import { TableColumn } from '../models/table-column.model'
import { tableExtractFiltersFromUrl } from './table-extract-filters-from-url'
import { tableSerializeFilters } from './table-serialize-filters'

function parse(qb: string) {
  return tableExtractFiltersFromUrl({ searchParams: new URLSearchParams({ qb }) }).queryBuilder
}

describe('tableExtractFiltersFromUrl', () => {
  it('drops empty filters without manufacturing a numeric zero or losing explicit zero and false', () => {
    const qb = '[id].[in].[()],[name].[not.in].[()],[id].[eq].[],[id].[in].[(,0,)],[active].[is].[false]'
    const { queryBuilder } = tableExtractFiltersFromUrl({
      searchParams: new URLSearchParams({ qb }),
      columns: [
        new TableColumn({ field: 'id', dataType: 'number' }),
        new TableColumn({ field: 'active', dataType: 'boolean' }),
      ],
    })

    expect(queryBuilder).toMatchObject([
      { value: [] },
      { value: [] },
      { value: undefined },
      { value: [0] },
      { value: false },
    ])
    expect(tableSerializeFilters(queryBuilder)).toBe('[id].[in].[(0)],[active].[is].[false]')
    expect(tableSerializeFilters([{ field: 'name', comparator: ComparatorEnum.EQUAL, value: '' }])).toBe('')
  })

  it('round-trips nested negated groups', () => {
    const qb = 'not_and([name].[eq].[Alpha],not_or([status].[in].[(Active,x)],and([id].[gt].[2])),[id].[lt].[9])'
    const [root] = parse(qb) as any[]

    expect(root).toMatchObject({ condition: 'NOT_AND', path: '0' })
    expect(root.children.map((child: any) => child.condition ?? child.field)).toEqual(['name', 'NOT_OR', 'id'])
    expect(root.children[1].children[1]).toMatchObject({ condition: 'AND', path: '0.children.1.children.1' })
    expect(tableSerializeFilters(parse(qb))).toBe(qb)
  })

  it('round-trips values containing commas and parentheses inside a group', () => {
    const rows = [
      {
        isGroup: true,
        condition: 'OR',
        children: [
          { field: 'name', comparator: 'eq', value: 'Smith, John' },
          { field: 'name', comparator: 'cs', value: 'a(b' },
          { field: 'name', comparator: 'eq', value: 'x)' },
          { field: 'status', comparator: 'in', value: ['a(b', 'c)', 'Smith, John', 'C:\\'] },
        ],
      },
      { field: 'id', comparator: 'gt', value: '2' },
    ] as any[]
    const qb = tableSerializeFilters(rows)
    const [group, sibling] = parse(qb) as any[]

    expect(group.children.map((child: any) => child.value)).toEqual(['Smith, John', 'a(b', 'x)', ['a(b', 'c)', 'Smith, John', 'C:\\']])
    expect(sibling).toMatchObject({ field: 'id', comparator: 'gt', value: '2', path: '1' })
    expect(tableSerializeFilters(parse(qb))).toBe(qb)
  })

  it('round-trips generated values through the serializer', () => {
    // The serializer writes values into brackets unescaped, so the parser cannot
    // restore a `]` in a value or an empty value; the generated values leave those
    // out. A comma or a backslash in a list item is escaped
    const text = fc.string({ minLength: 1 }).filter(value => !value.includes(']'))
    const condition = fc.record({
      field: fc.constantFrom('name', 'status'),
      comparator: fc.constantFrom('eq', 'cs', 'stw'),
      value: text,
    })
    const listCondition = fc.record({
      field: fc.constant('tags'),
      comparator: fc.constantFrom('in', 'not.in'),
      value: fc.array(text, { minLength: 1, maxLength: 4 }),
    })
    const rows = fc.array(fc.oneof(condition, listCondition), { minLength: 1, maxLength: 4 })
      .chain(children => fc.record({
        group: fc.constant({ isGroup: true, condition: 'AND', children }),
        sibling: condition,
      }))

    fc.assert(fc.property(rows, ({ group, sibling }) => {
      const qb = tableSerializeFilters([group, sibling] as any[])
      const [parsedGroup, parsedSibling] = parse(qb) as any[]

      expect(parsedGroup.children.map((child: any) => child.value)).toEqual(group.children.map(child => child.value))
      expect(parsedSibling?.value).toEqual(sibling.value)
    }), { numRuns: 500 })
  })

  it('leaves out groups whose filters have no value, negated ones too', () => {
    const empty = (condition: string) => ({ isGroup: true, condition, path: '0', children: [{ field: 'name', comparator: 'eq', value: undefined }] })

    expect(tableSerializeFilters([empty('NOT_AND'), empty('OR')] as any)).toBe('')
  })

  it('round-trips a `]` inside a value, written doubled', () => {
    const rows = [{ field: 'name', comparator: 'eq', value: 'a],[b]' }, { field: 'id', comparator: 'gt', value: 2 }]
    const qb = tableSerializeFilters(rows as any)

    expect(qb).toBe('[name].[eq].[a]],[b]]],[id].[gt].[2]')
    expect(parse(qb)).toMatchObject([{ field: 'name', value: 'a],[b]' }, { field: 'id', value: '2' }])
  })

  it('reads a single selector value as a list', () => {
    expect(parse('[status].[in].[Active]')[0]).toMatchObject({ value: ['Active'] })
    expect(parse('[status].[not.in].[Active]')[0]).toMatchObject({ value: ['Active'] })
  })

  it('skips segments with an unknown comparator', () => {
    expect(tableSerializeFilters(parse('and([a].[bogus].[1],[b].[eq].[2])'))).toBe('and([b].[eq].[2])')
    expect(parse('[a].[bogus].[1]')).toEqual([])
  })

  it('keeps an unclosed group and does not read a bare keyword as a group', () => {
    expect(tableSerializeFilters(parse('not_and([a].[eq].[1]'))).toBe('not_and([a].[eq].[1])')
    expect(parse('or')).toEqual([])
  })

  it('drops groups nested beyond the depth limit', () => {
    const depth = 5000
    const [root] = parse(`${'and('.repeat(depth)}[a].[eq].[1]${')'.repeat(depth)}`) as any[]
    let levels = 0

    for (let group = root; group?.children; group = group.children[0]) {
      levels++
    }

    expect(levels).toBe(32)
  })

  it('terminates without throwing on arbitrary input', () => {
    const token = fc.constantFrom(
      'and(',
      'or(',
      'not_and(',
      'not_or(',
      'and',
      'or',
      'not_',
      '(',
      ')',
      ',',
      '[',
      ']',
      '.',
      '[a]',
      '[eq]',
      '[in]',
      '[(x,y)]',
    )
    const input = fc.oneof(
      fc.string(),
      fc.array(fc.oneof(token, fc.string({ maxLength: 3 })), { maxLength: 40 }).map(parts => parts.join('')),
    )

    fc.assert(fc.property(input, input, (qb, filters) => {
      const result = tableExtractFiltersFromUrl({ searchParams: new URLSearchParams({ qb, filters }) })

      expect(Array.isArray(result.queryBuilder) && Array.isArray(result.filters)).toBe(true)
    }), { numRuns: 2000 })
  })
})
