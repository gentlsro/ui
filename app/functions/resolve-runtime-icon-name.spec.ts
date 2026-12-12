import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { resolveRuntimeIconName } from './resolve-runtime-icon-name'

describe('runtime icon provider names', () => {
  it('round-trips canonical/legacy values from generated collection and icon names', () => {
    const name = fc.stringMatching(/^[a-z][a-z0-9-]{1,18}$/)
    fc.assert(fc.property(name, name, (collection, id) => {
      const options = { collections: [collection] }
      const expected = `${collection}:${id}`
      expect(resolveRuntimeIconName(expected, options)).toBe(expected)
      expect(resolveRuntimeIconName(`i-${expected}`, options)).toBe(expected)
      expect(resolveRuntimeIconName(`i-${collection}-${id}`, options)).toBe(expected)
    }), { examples: [['i-0', 'a0']] })
  })
})
