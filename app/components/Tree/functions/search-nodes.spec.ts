import { describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import Tree from '../Tree.vue'
import { useSearching } from '#layers/utilities/app/composables/useSearching'
import type { ITreeNode } from '../types/tree-node.type'
import type { ITreeProps } from '../types/tree-props.type'
import { createTreeSearch } from './search-nodes'

const labels = ['Apple', 'Pineapple', 'Banana']
const nodesFlattened: ITreeNode[] = labels.map((label, id) => ({ id, ref: { id, label } }))

function search(query: string, searchConfig?: ITreeProps['searchConfig']) {
  const result = createTreeSearch({
    nodesFlattened,
    searchConfig: { enabled: true, includeInSearch: true, ...searchConfig },
    searching: useSearching(),
  })(query)
  if (!Array.isArray(result)) {
    throw new TypeError('Built-in tree search must be synchronous')
  }

  return result.map(node => node.ref.label)
}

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

  it('keeps eligible nodes when a parent replaces inline search options', async () => {
    const includeInSearch = vi.fn(() => true)
    const wrapper = await mountSuspended(Tree, {
      props: {
        modelValue: nodesFlattened.map(node => node.ref),
        search: 'pine',
        searchConfig: { enabled: true, includeInSearch },
      },
    })

    try {
      await vi.waitFor(() => expect(wrapper.text()).toContain('Pineapple'))
      expect(includeInSearch).toHaveBeenCalled()
      includeInSearch.mockClear()
      await wrapper.setProps({
        search: 'banana',
        searchConfig: { enabled: true, includeInSearch, inputProps: { placeholder: 'Find' } },
      })
      await vi.waitFor(() => expect(wrapper.text()).toContain('Banana'))
      expect(includeInSearch).not.toHaveBeenCalled()
    } finally {
      wrapper.unmount()
    }
  })

  it('matches contained text by default instead of fuzzy matches', () => {
    expect(search('aple')).toEqual([])
    expect(search('ple')).toEqual(['Apple', 'Pineapple'])
  })

  it('applies a configured token', () => {
    expect(search('app', { fuseSearchToken: '^' })).toEqual(['Apple'])
    expect(search('apple', { fuseSearchToken: '$' })).toEqual(['Apple', 'Pineapple'])
  })
})
