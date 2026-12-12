// Types
import type { ITreeNode } from '../types/tree-node.type'
import type { ITreeProps } from '../types/tree-props.type'

import { createCollectionQuery } from '../../shared/collection-query'

export function createTreeSearch<T extends IItem = IItem>(payload: {
  nodesFlattened: ITreeNode<T>[]
  labelKey?: string
  nodeById?: Record<ITreeNode['id'], ITreeNode<T>>
  ancestorIdsByNodeId?: Record<ITreeNode['id'], ITreeNode['id'][]>
  parentIdByNodeId?: Record<ITreeNode['id'], ITreeNode['id'] | undefined>
  childrenIdsByNodeId?: Record<ITreeNode['id'], ITreeNode['id'][]>
  searchConfig?: ITreeProps<T>['searchConfig']
  searching: ReturnType<typeof useSearching>
}) {
  const {
    nodesFlattened,
    labelKey = 'label',
    nodeById,
    ancestorIdsByNodeId,
    parentIdByNodeId,
    childrenIdsByNodeId,
    searchConfig,
    searching,
  } = payload

  const includeInSearchConfig = searchConfig?.includeInSearch
  const includeInSearch = typeof includeInSearchConfig === 'boolean'
    ? includeInSearchConfig
    : false

  function shouldIncludeInSearch(node: ITreeNode<T>): boolean {
    if (typeof includeInSearchConfig === 'function') {
      const parentId = parentIdByNodeId?.[node.id]
      const parent = !isNil(parentId) ? nodeById?.[parentId]?.ref : undefined
      const childrenIds = childrenIdsByNodeId?.[node.id] ?? []

      const children = childrenIds
        .map(childId => nodeById?.[childId]?.ref)
        .filter(Boolean) as T[]

      return includeInSearchConfig({
        item: node.ref,
        children,
        parent,
      })
    }

    if (includeInSearch) {
      return true
    }

    const hasChildren = !!childrenIdsByNodeId?.[node.id]?.length

    return !hasChildren
  }

  const candidates = computed(() => nodesFlattened.filter(shouldIncludeInSearch))
  const query = createCollectionQuery<ITreeNode<T>>(searching, {
    rowsRef: candidates,
    fuseSearchToken: searchConfig?.fuseSearchToken ?? "'",
    fuseOptions: {
      keys: [`ref.${labelKey}`],
      useExtendedSearch: true,
      ...searchConfig?.fuseOptions,
    },
  })

  return function searchNodes(search: string): ITreeNode<T>[] | Promise<ITreeNode<T>[]> {
    if (searchConfig?.fnc) {
      // Give custom filters a fresh array and enforce eligibility on their results too.
      const result = searchConfig.fnc(search, nodesFlattened.filter(shouldIncludeInSearch))
      const finish = (nodes: ITreeNode<T>[]) => includeParents(nodes.filter(shouldIncludeInSearch))

      return Array.isArray(result) ? finish(result) : result.then(finish)
    }

    return search ? includeParents(query(search).map(hit => hit.item)) : nodesFlattened
  }

  function includeParents(nodesFiltered: ITreeNode<T>[]) {
    if (!searchConfig?.keepParents) {
      return nodesFiltered
    }

    const visibleNodeIds = new Set(nodesFiltered.map(node => node.id))

    for (const node of nodesFiltered) {
      const ancestorIds = ancestorIdsByNodeId?.[node.id] ?? []

      for (const ancestorId of ancestorIds) {
        visibleNodeIds.add(ancestorId)
      }
    }
    nodesFiltered = nodesFlattened.filter(node => visibleNodeIds.has(node.id))

    // Keep the same array when no nodes were filtered out.
    return nodesFiltered.length === nodesFlattened.length ? nodesFlattened : nodesFiltered
  }
}
