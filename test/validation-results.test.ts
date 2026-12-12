import { type } from 'arktype'
import { describe, expect, it } from 'vitest'

import { isFieldRequired } from '../app/functions/is-field-required'

describe('validation results by shape', () => {
  it('reads required fields from nested ArkType objects and array items', () => {
    const schema = type({
      'name': 'string',
      'address?': { 'street': 'string', 'zip?': 'string' },
      'tags': type({ 'label': 'string', 'note?': 'string' }).array(),
      'pair': ['string', { 'x?': 'number' }],
    })

    expect(isFieldRequired({ path: 'address', schema })).toBe(false)
    expect(isFieldRequired({ path: 'address.street', schema })).toBe(true)
    expect(isFieldRequired({ path: 'address.zip', schema })).toBe(false)
    expect(isFieldRequired({ path: 'tags.0.label', schema })).toBe(true)
    expect(isFieldRequired({ path: 'tags.0.note', schema })).toBe(false)
    expect(isFieldRequired({ path: 'pair.1.x', schema })).toBe(false)
    // Paths the schema cannot resolve keep the previous answer: required
    expect(isFieldRequired({ path: 'unknown', schema })).toBe(true)
    expect(isFieldRequired({ path: 'name.length', schema })).toBe(true)
    expect(isFieldRequired({ path: 'tags.0', schema })).toBe(true)
  })
})
