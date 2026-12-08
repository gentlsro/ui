import { describe, expect, it } from 'vitest'
import { tableMergeQueryParams } from './table-apply-query-params'

describe('tableMergeQueryParams', () => {
  it('replaces incoming keys and preserves their repeated values', () => {
    const current = new URLSearchParams('tag=old&tag=older&keep=yes')
    const incoming = new URLSearchParams('tag=new&tag=newer')

    const result = tableMergeQueryParams({ current, incoming })

    expect(result.getAll('tag')).toEqual(['new', 'newer'])
    expect(result.get('keep')).toBe('yes')
    expect(current.toString()).toBe('tag=old&tag=older&keep=yes')
    expect(incoming.toString()).toBe('tag=new&tag=newer')
  })
})
