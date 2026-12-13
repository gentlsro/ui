import { describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { listItemAdd, listItemSelect, shouldListPickFocusSearch } from './list-item-select'
import { isListItemSelected } from './helpers/is-list-item-selected'
import type { IListItem } from '../types/list-item.type'
import type { IListItemToAdd } from '../types/list-item-to-add.type'
import type { IListEmitFncs } from '../types/list-emit-fncs.type'
import type { ISearchInputExpose } from '../../Inputs/TextInput/types/search-input-expose.type'

/**
 * A mouse pick returns the focus to the List's search (a Selector's menu keeps typing), but a List whose search has
 * its autofocus off (the playground's sidebar navigation) must not grab the focus on every pick
 */
describe('list search focus on a pick', () => {
  it('focuses the search after a mouse pick by default', () => {
    expect(shouldListPickFocusSearch('mouse', { enabled: true })).toBe(true)
    expect(shouldListPickFocusSearch('mouse', undefined)).toBe(true)
    expect(shouldListPickFocusSearch('mouse', { enabled: true, inputProps: { autofocus: true } })).toBe(true)
  })

  it('keeps the focus off the search when its autofocus is off', () => {
    expect(shouldListPickFocusSearch('mouse', { enabled: true, inputProps: { autofocus: false } })).toBe(false)
  })

  it('does not focus the search after a touch or pen pick, or a keyboard one', () => {
    expect(shouldListPickFocusSearch('touch', { enabled: true })).toBe(false)
    expect(shouldListPickFocusSearch('pen', { enabled: true })).toBe(false)
    expect(shouldListPickFocusSearch(undefined, { enabled: true })).toBe(false)
  })

  it.each([true, false])('selects the search text after a pick only when asked (%s)', async shouldFocusSearch => {
    const item: IListItem = { id: 'a', label: 'Alpha', path: '', index: 0, ref: { id: 'a', label: 'Alpha' } } as IListItem
    const select = vi.fn()

    await listItemSelect({
      selection: ref(undefined),
      item,
      itemByKey: { a: item.ref },
      selectionConfig: { enabled: true, emitKey: true },
      addConfig: undefined,
      isSelected: false,
      addedItems: ref([]),
      emits: { select: vi.fn(), unselect: vi.fn() } as never,
      searchInput: { select } as unknown as ISearchInputExpose,
      shouldFocusSearch,
      validation: { validate: () => ({ isValid: true }), reset: vi.fn() } as never,
    })

    expect(select).toHaveBeenCalledTimes(shouldFocusSearch ? 1 : 0)
  })
})

function createSelectPayload(overrides: Partial<Parameters<typeof listItemSelect>[0]>) {
  const item = { id: 'a', label: 'Alpha', path: '', index: 0, ref: { id: 'a', label: 'Alpha' } } as IListItem

  return {
    selection: ref<unknown>('a'),
    item,
    itemByKey: { a: item.ref },
    selectionConfig: { enabled: true, emitKey: true },
    addConfig: undefined,
    isSelected: true,
    addedItems: ref([]),
    emits: { select: vi.fn(), unselect: vi.fn() } as never,
    searchInput: undefined,
    validation: { validate: () => ({ isValid: true }), reset: vi.fn() } as never,
    ...overrides,
  } as Parameters<typeof listItemSelect>[0]
}

describe('list selection emptyValue', () => {
  it('keeps undefined (single) and [] (multi) when no emptyValue is set', async () => {
    const single = createSelectPayload({})
    await listItemSelect(single)
    expect(single.selection.value).toBeUndefined()

    const multi = createSelectPayload({ selection: ref(['a']), selectionConfig: { enabled: true, emitKey: true, multi: true } })
    await listItemSelect(multi)
    expect(multi.selection.value).toEqual([])
  })

  it.each([null, '', 0])('sets emptyValue %j when the selection becomes empty', async emptyValue => {
    const single = createSelectPayload({ selectionConfig: { enabled: true, emitKey: true, emptyValue } })
    await listItemSelect(single)
    expect(single.selection.value).toBe(emptyValue)

    const multi = createSelectPayload({
      selection: ref(['a']),
      selectionConfig: { enabled: true, emitKey: true, multi: true, emptyValue },
    })
    await listItemSelect(multi)
    expect(multi.selection.value).toBe(emptyValue)
  })

  it('treats a selection equal to emptyValue as empty when selecting', async () => {
    const multi = createSelectPayload({
      selection: ref('none'),
      isSelected: false,
      selectionConfig: { enabled: true, emitKey: true, multi: true, emptyValue: 'none' },
    })
    await listItemSelect(multi)
    expect(multi.selection.value).toEqual(['a'])
  })
})

describe('list selection emptyValue as a row key or an array', () => {
  const row0 = { id: 0, label: 'Zero', path: '', index: 0, ref: { id: 0, label: 'Zero' } } as unknown as IListItem

  it('does not mark the row keyed like a non-nil emptyValue as selected', () => {
    expect(isListItemSelected({ item: row0, selection: 0, itemKey: 'id', emptyValue: 0 })).toBe(false)
    expect(isListItemSelected({ item: row0, selection: 0, itemKey: 'id' })).toBe(true)
  })

  it('treats an array emptyValue as no selection for the row state and the next pick', async () => {
    const emptyValue = ['all']
    const allRow = { ...row0, id: 'all', ref: { id: 'all', label: 'All' } } as unknown as IListItem

    expect(isListItemSelected({ item: allRow, selection: ['all'], itemKey: 'id', emptyValue })).toBe(false)

    const multi = createSelectPayload({
      selection: ref(['all']),
      isSelected: false,
      selectionConfig: { enabled: true, emitKey: true, multi: true, emptyValue },
    })
    await listItemSelect(multi)
    expect(multi.selection.value).toEqual(['a'])
  })

  it('clearing back to emptyValue 0 leaves row 0 unselected, so its next click selects it', async () => {
    const single = createSelectPayload({
      selection: ref<unknown>(5),
      item: { ...row0, id: 5 } as unknown as IListItem,
      selectionConfig: { enabled: true, emitKey: true, emptyValue: 0 },
    })
    await listItemSelect(single)
    expect(single.selection.value).toBe(0)
    expect(isListItemSelected({ item: row0, selection: single.selection.value, itemKey: 'id', emptyValue: 0 }))
      .toBe(false)
  })
})

describe('list add with a custom itemLabel', () => {
  // As `listHandleAddSearch` builds the candidate: the record keeps the search under the `itemLabel` key
  function createCandidate() {
    return {
      id: 'tmp1',
      label: 'Gamma',
      path: '-1',
      index: -1,
      ref: { id: 'tmp1', name: 'Gamma' },
      _isNew: true,
    } as IListItemToAdd
  }

  it('adds the record with its label when the selection is off', () => {
    const add = vi.fn()

    listItemAdd({
      item: createCandidate(),
      addedItems: ref([]),
      addConfig: { enabled: true },
      emits: { add } as never as IListEmitFncs,
      itemLabel: 'name',
      searchInput: undefined,
      validation: { validate: () => ({ isValid: true }), reset: vi.fn() } as never,
    })

    expect(add).toHaveBeenCalledWith(expect.objectContaining({ id: 'Gamma', ref: { id: 'Gamma', name: 'Gamma' } }))
  })

  it('adds and selects the record with its label when the selection is on', async () => {
    const add = vi.fn()
    const payload = createSelectPayload({
      selection: ref(undefined),
      item: createCandidate(),
      itemByKey: {},
      isSelected: false,
      itemLabel: 'name',
      addConfig: { enabled: true },
      emits: { add, select: vi.fn() } as never,
    })

    await listItemSelect(payload)

    expect(add).toHaveBeenCalledWith(expect.objectContaining({ id: 'Gamma', ref: { id: 'Gamma', name: 'Gamma' } }))
    expect(payload.selection.value).toBe('Gamma')
  })
})

describe('list add without selection', () => {
  function createAddPayload(valid = true) {
    const clear = vi.fn()

    return {
      clear,
      payload: {
        item: { id: 'new:Gamma', label: 'Gamma', path: '', index: 0, ref: { label: 'Gamma' }, _isNew: true } as IListItemToAdd,
        addedItems: ref<IListItemToAdd[]>([
          { id: 'Beta', label: 'Beta', path: '', index: 0, ref: { id: 'Beta', label: 'Beta' }, _isNew: false },
        ]),
        addConfig: { enabled: true },
        emits: { add: vi.fn(), select: vi.fn() } as never as IListEmitFncs,
        searchInput: { clear } as unknown as ISearchInputExpose,
        validation: { validate: () => ({ isValid: valid }), reset: vi.fn() } as never,
      },
    }
  }

  it('adds the item next to the earlier ones, emits add:item and clears the search', async () => {
    const { payload, clear } = createAddPayload()
    listItemAdd(payload)
    expect(payload.addedItems.value.map(item => item.id)).toEqual(['Beta', 'Gamma'])
    expect(payload.emits.add).toHaveBeenCalledWith(expect.objectContaining({ id: 'Gamma', _isCreate: true }))
    expect(payload.emits.select).not.toHaveBeenCalled()
    await nextTick()
    expect(clear).toHaveBeenCalledWith(true)
  })

  it('adds nothing when the search fails validation', async () => {
    const { payload, clear } = createAddPayload(false)
    listItemAdd(payload)
    expect(payload.addedItems.value).toHaveLength(1)
    expect(payload.emits.add).not.toHaveBeenCalled()
    await nextTick()
    expect(clear).not.toHaveBeenCalled()
  })
})
