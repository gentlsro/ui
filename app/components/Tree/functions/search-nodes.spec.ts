import { describe, expect, it } from 'vitest'
import { useSearching } from '#layers/utilities/app/composables/useSearching'
import type { ITreeNode } from '../types/tree-node.type'
import { createTreeSearch } from './search-nodes'

const labels = ['Apple', 'Pineapple', 'Banana']
const nodesFlattened: ITreeNode[] = labels.map((label, id) => ({ id, ref: { id, label } }))

describe('searchNodes fuseSearchToken', () => {
  it('reuses eligible nodes and respects reactive eligibility and parent order', () => {
    const eligible = ref(1)
    let checks = 0
    const query = createTreeSearch({
      nodesFlattened,
      ancestorIdsByNodeId: { 1: [0], 2: [0] },
      searchConfig: {
        keepParents: true,
        includeInSearch: ({ item }) => {
          checks++

          return item.id === eligible.value
        },
      },
      searching: useSearching(),
    })

    expect(query('')).toBe(nodesFlattened)
    expect(checks).toBe(0)
    expect(query('pine')).toEqual(nodesFlattened.slice(0, 2))
    expect(query('banana')).toEqual([])
    expect(checks).toBe(3)
    eligible.value = 2
    expect(query('banana')).toEqual([nodesFlattened[0], nodesFlattened[2]])
  })
})
