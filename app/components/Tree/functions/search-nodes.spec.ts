import { describe, expect, it } from 'vitest'
import { useSearching } from '#layers/utilities/app/composables/useSearching'
import type { ITreeNode } from '../types/tree-node.type'
import type { ITreeProps } from '../types/tree-props.type'
import { searchNodes } from './search-nodes'

const labels = ['Apple', 'Pineapple', 'Banana']
const nodesFlattened: ITreeNode[] = labels.map((label, id) => ({ id, ref: { id, label } }))

function search(query: string, searchConfig?: ITreeProps['searchConfig']) {
  const result = searchNodes({
    nodesFlattened,
    search: query,
    searchConfig: { enabled: true, includeInSearch: true, ...searchConfig },
    searchData: useSearching().searchDataSync,
  })
  if (!Array.isArray(result)) {
    throw new TypeError('Built-in tree search must be synchronous')
  }

  return result.map(node => node.ref.label)
}

describe('searchNodes fuseSearchToken', () => {
  it('matches contained text by default instead of fuzzy matches', () => {
    expect(search('aple')).toEqual([])
    expect(search('ple')).toEqual(['Apple', 'Pineapple'])
  })

  it('applies a configured token', () => {
    expect(search('app', { fuseSearchToken: '^' })).toEqual(['Apple'])
    expect(search('apple', { fuseSearchToken: '$' })).toEqual(['Apple', 'Pineapple'])
  })
})
