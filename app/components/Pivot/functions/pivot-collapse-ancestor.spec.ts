import { describe, expect, it } from 'vitest'
import { isPivotRowCellHiddenByCollapsedAncestor } from './pivot-group-collapse'

/**
 * A collapsed set that only answers `has`: with every group collapsed on a large hierarchy, scanning the set per
 * rendered cell or header is O(cells x groups), so the ancestor checks must look up the cell's own ancestors
 */
class LookupOnlySet extends Set<string> {
  override [Symbol.iterator](): SetIterator<string> {
    throw new Error('The collapsed set must not be iterated')
  }

  override forEach(): void {
    throw new Error('The collapsed set must not be iterated')
  }

  override values(): SetIterator<string> {
    throw new Error('The collapsed set must not be iterated')
  }

  override keys(): SetIterator<string> {
    throw new Error('The collapsed set must not be iterated')
  }

  override entries(): SetIterator<[string, string]> {
    throw new Error('The collapsed set must not be iterated')
  }
}

function collapsed(...ids: string[]) {
  const set = new LookupOnlySet()

  ids.forEach(id => Set.prototype.add.call(set, id))

  return set
}

describe('row cell hidden by a collapsed ancestor', () => {
  it('is not hidden by a sibling whose key is a string prefix of its own', () => {
    expect(isPivotRowCellHiddenByCollapsedAncestor('1:ab/c', collapsed('0:a'))).toBe(false)
  })
})
