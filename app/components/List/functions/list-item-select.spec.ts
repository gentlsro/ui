import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { listItemSelect, shouldListPickFocusSearch } from './list-item-select'
import type { IListItem } from '../types/list-item.type'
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
