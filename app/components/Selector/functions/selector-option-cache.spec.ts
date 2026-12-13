import { describe, expect, it } from 'vitest'
import { createSelectorOptionCache, getSelectorValueKeys } from './selector-option-cache'

const person = (id: number) => ({ id, name: `Person ${id}` })

describe('getSelectorValueKeys', () => {
  it('reads keys from keys and option objects and skips empty values', () => {
    expect(getSelectorValueKeys({ value: [17, person(3), '', null], optionKey: 'id' })).toEqual(['17', '3'])
    expect(getSelectorValueKeys({ value: 'none', optionKey: 'id', emptyValue: 'none' })).toEqual([])
    expect(getSelectorValueKeys({ value: undefined, optionKey: 'id' })).toEqual([])
  })
})

describe('createSelectorOptionCache', () => {
  it('keeps a selected key\'s option after a remote search replaces the options', () => {
    const resolve = createSelectorOptionCache()

    resolve({ options: [person(17), person(18)], value: [17], optionKey: 'id' })
    const byKey = resolve({ options: [person(2), person(20)], value: [17], optionKey: 'id' })

    expect(byKey['17']).toEqual(person(17))
    expect(byKey['20']).toEqual(person(20))
  })

  it('drops options that are neither current nor selected', () => {
    const resolve = createSelectorOptionCache()

    resolve({ options: [person(17), person(18)], value: [17], optionKey: 'id' })
    resolve({ options: [person(2)], value: [17], optionKey: 'id' })
    const byKey = resolve({ options: [], value: [17, 18], optionKey: 'id' })

    expect(Object.keys(byKey)).toEqual(['17'])
  })

  it('prefers the current options over the cache, the selected objects and the initial map', () => {
    const resolve = createSelectorOptionCache()
    const renamed = { id: 1, name: 'Renamed' }

    const byKey = resolve({
      options: [renamed],
      addedItems: [{ _isCreate: true, ref: { id: 9, name: 'Created' } }],
      initialMap: { 1: { id: 1, name: 'Initial' }, 5: { id: 5, name: 'Mapped' } },
      value: [{ id: 1, name: 'Stale' }],
      optionKey: 'id',
    })

    expect(byKey['1']).toBe(renamed)
    expect(byKey['5']?.name).toBe('Mapped')
    expect(byKey['9']?.name).toBe('Created')
  })
})
