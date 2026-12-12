import { describe, expect, it, vi } from 'vitest'
import fc from 'fast-check'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import List from '../List.vue'
import { buildListItems, useListItemsTransformer } from './build-list-items'

const options = { fuseOptions: { keys: ['label'] }, sortBy: [], addedItemById: {} }

describe('list data contracts', () => {
  it('provides synchronous built-in results while preserving the async helper API', async () => {
    const transform = useListItemsTransformer()
    const items = [{ id: 0, label: 'Zero' }, { id: 1, label: 'One' }]
    const payload = { ...options, items, search: 'Zero', searchConfig: { enabled: false } }
    const result = transform(payload)
    expect(result).not.toBeInstanceOf(Promise)
    expect(result).toMatchObject({ hasExactMatch: true, items: [{ id: 0, label: 'Zero' }, { id: 1, label: 'One' }] })
    expect(buildListItems(payload)).toBeInstanceOf(Promise)
    expect(await buildListItems(payload)).toEqual(result)
  })

  it('indexes a prefilled search once without writing initial rows back to the parent', async () => {
    const normalizeFnc = vi.fn((value: string) => value.toLowerCase())
    const wrapper = await mountSuspended(List, {
      props: {
        items: [{ id: 1, label: 'Alpha' }, { id: 2, label: 'Beta' }],
        search: 'alp',
        searchConfig: { enabled: true, normalizeFnc },
      },
    })

    try {
      expect(wrapper.findAll('[data-slot="label"]').map(el => el.text())).toEqual(['Alpha'])
      expect(normalizeFnc.mock.calls.filter(([value]) => value === 'Beta')).toHaveLength(1)
      expect(wrapper.emitted('update:items')).toBeUndefined()
    } finally {
      wrapper.unmount()
    }
  })

  it('renders local results in the same Vue flush and reuses the index until rows change', async () => {
    const normalizeFnc = vi.fn((value: string) => value.toLowerCase())
    const wrapper = await mountSuspended(List, {
      props: {
        items: [{ id: 1, label: 'Alpha' }, { id: 2, label: 'Beta' }],
        searchConfig: { enabled: true, normalizeFnc },
      },
    })

    try {
      await wrapper.setProps({ search: 'alp' })
      expect(wrapper.findAll('[data-slot="label"]').map(el => el.text())).toEqual(['Alpha'])
      normalizeFnc.mockClear()
      await wrapper.setProps({ search: 'bet', searchConfig: { enabled: true, normalizeFnc, hidden: true } })
      expect(wrapper.get('[data-slot="label"]').text()).toBe('Beta')
      expect(normalizeFnc.mock.calls).toEqual([['bet']])
      expect(wrapper.emitted('update:items')).toBeUndefined()
      await wrapper.setProps({ items: [{ id: 3, label: 'Better' }] })
      expect(wrapper.get('[data-slot="label"]').text()).toBe('Better')
    } finally {
      wrapper.unmount()
    }
  })

  it('retires an add row while the same query refreshes and refuses stale selections', async () => {
    const pending = Promise.withResolvers<IItem[]>()
    const items = [{ id: 1, label: 'Ada' }]
    const wrapper = await mountSuspended(List, {
      props: {
        items: [],
        search: 'Ada',
        searchConfig: { enabled: true, fnc: (_, rows) => rows.length ? pending.promise : rows },
        addConfig: { enabled: true },
        selectionConfig: { enabled: true },
      },
    })

    try {
      const store = wrapper.vm.store()
      const candidate = store.preAddedItem.value
      expect(candidate?.label).toBe('Ada')
      await wrapper.setProps({ items })
      expect(wrapper.find('[data-slot="new-icon"]').exists()).toBe(false)
      store.handleSelect(candidate)
      expect(wrapper.emitted('add')).toBeUndefined()
      pending.resolve(items)
      await flushPromises()
      expect(wrapper.findAll('[data-slot="label"]').map(el => el.text())).toEqual(['Ada'])
      expect(wrapper.find('[data-slot="new-icon"]').exists()).toBe(false)
      store.handleSelect(candidate)
      expect(wrapper.emitted('add')).toBeUndefined()
    } finally {
      pending.resolve([])
      wrapper.unmount()
    }
  })

  it('ignores a late custom filter after a newer search has rendered', async () => {
    const pending = Promise.withResolvers<IItem[]>()
    const items = [{ id: 1, label: 'Alpha' }, { id: 2, label: 'Beta' }]
    const filter = vi.fn((search: string | undefined, rows: IItem[]) =>
      search === 'Alpha' ? pending.promise : rows.filter(row => row.label.includes(search ?? '')))
    const wrapper = await mountSuspended(List, {
      props: { items, searchConfig: { enabled: true, fnc: filter } },
    })

    try {
      filter.mockClear()
      await wrapper.setProps({ search: 'Alpha' })
      await wrapper.setProps({ search: 'Beta' })
      expect(filter.mock.calls.map(([search]) => search)).toEqual(['Alpha', 'Beta'])
      expect(wrapper.get('[data-slot="label"]').text()).toBe('Beta')
      pending.resolve([items[0]!])
      await flushPromises()
      expect(wrapper.get('[data-slot="label"]').text()).toBe('Beta')
    } finally {
      pending.resolve([])
      wrapper.unmount()
    }
  })

  it('keeps the previous results until the matching remote query resolves', async () => {
    const response = Promise.withResolvers<{ data: IItem[] }>()
    const filter = vi.fn((search: string | undefined, rows: IItem[]) =>
      rows.filter(row => row.label.includes(search ?? '')))
    const load = vi.fn(() => response.promise)
    const wrapper = await mountSuspended(List, {
      props: {
        items: [{ id: 1, label: 'Alpha' }],
        loadData: { fnc: load, onSearch: true },
        searchConfig: { enabled: true, syncWithLoad: true, fnc: filter },
      },
    })

    try {
      await wrapper.setProps({ search: 'Beta' })
      await vi.waitFor(() => expect(load).toHaveBeenCalledOnce())
      expect(wrapper.get('[data-slot="label"]').text()).toBe('Alpha')
      response.resolve({ data: [{ id: 2, label: 'Beta' }, { id: 3, label: 'Delta' }] })
      await vi.waitFor(() => expect(wrapper.get('[data-slot="label"]').text()).toBe('Beta'))
      expect(filter.mock.calls.filter(([text]) => text === 'Beta')).toHaveLength(1)
      expect(wrapper.findAll('[data-slot="label"]')).toHaveLength(1)
    } finally {
      wrapper.unmount()
    }
  })

  it('ignores short local searches and suppresses duplicate additions without highlighting', async () => {
    const wrapper = await mountSuspended(List, {
      props: {
        items: [{ id: 1, label: 'Alpha' }, { id: 2, label: 'Beta' }],
        search: 'Al',
        searchConfig: { enabled: true, minChars: 3, fuseOptions: { keys: ['label'], includeMatches: false } },
        addConfig: { enabled: true },
      },
    })

    try {
      expect(wrapper.findAll('[data-slot="label"]').map(el => el.text())).toEqual(['Alpha', 'Beta'])
      await wrapper.setProps({ search: 'Alpha' })
      await vi.waitFor(() => expect(wrapper.findAll('[data-slot="label"]')).toHaveLength(1))
      expect(wrapper.find('[data-slot="new-icon"]').exists()).toBe(false)
      await wrapper.setProps({ search: 'Alphabeta' })
      await vi.waitFor(() => expect(wrapper.find('[data-slot="new-icon"]').exists()).toBe(true))
      await wrapper.setProps({ search: 'Al' })
      await vi.waitFor(() => expect(wrapper.findAll('[data-slot="label"]')).toHaveLength(2))
      expect(wrapper.find('[data-slot="new-icon"]').exists()).toBe(false)
    } finally {
      wrapper.unmount()
    }
  })

  it('waits for the initial remote page before offering a new item', async () => {
    const response = Promise.withResolvers<{ data: IItem[] }>()
    const wrapper = await mountSuspended(List, {
      props: {
        search: 'Alpha',
        loadData: { fnc: () => response.promise, onSearch: true },
        searchConfig: { enabled: true, syncWithLoad: true },
        addConfig: { enabled: true },
      },
    })

    try {
      expect(wrapper.find('[data-slot="new-icon"]').exists()).toBe(false)
      response.resolve({ data: [{ id: 1, label: 'Alpha' }] })
      await vi.waitFor(() => expect(wrapper.get('[data-slot="label"]').text()).toBe('Alpha'))
      expect(wrapper.find('[data-slot="new-icon"]').exists()).toBe(false)
    } finally {
      response.resolve({ data: [] })
      wrapper.unmount()
    }
  })

  it('cancels remote queries below minChars and only offers additions for the accepted query', async () => {
    const pending = Promise.withResolvers<{ data: IItem[] }>()
    const load = vi.fn(async ({ search }: { search?: string }) => {
      if (search === 'Beta') {
        return pending.promise
      }

      return { data: [{ id: 1, label: 'Alpha' }] }
    })
    const wrapper = await mountSuspended(List, {
      props: {
        items: [],
        loadData: { fnc: load, onSearch: 20, immediate: false },
        searchConfig: { enabled: true, syncWithLoad: true, minChars: 3, highlight: true },
        addConfig: { enabled: true },
      },
    })

    try {
      await wrapper.setProps({ search: 'Skip' })
      await wrapper.setProps({ search: '' })
      await wrapper.setProps({ search: 'Alp' })
      expect(wrapper.find('[data-slot="new-icon"]').exists()).toBe(false)
      await vi.waitFor(() => expect(wrapper.get('[data-slot="match"]').text()).toBe('Alp'))
      expect(wrapper.find('[data-slot="new-icon"]').exists()).toBe(true)
      await wrapper.setProps({ search: 'Beta' })
      await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(2))
      expect(wrapper.find('[data-slot="new-icon"]').exists()).toBe(false)
      expect(wrapper.get('[data-slot="match"]').text()).toBe('Alp')
      await wrapper.setProps({ search: '' })
      pending.resolve({ data: [{ id: 2, label: 'Beta' }] })
      await vi.waitFor(() => expect(wrapper.findAll('[data-slot="label"]')).toHaveLength(0))
      expect(wrapper.emitted('fetch:data')).toHaveLength(1)
      await wrapper.setProps({ search: 'Alpha' })
      await vi.waitFor(() => expect(wrapper.get('[data-slot="match"]').text()).toBe('Alpha'))
      await wrapper.setProps({ search: 'Al' })
      await vi.waitFor(() => expect(wrapper.findAll('[data-slot="label"]')).toHaveLength(0))
    } finally {
      pending.resolve({ data: [] })
      wrapper.unmount()
    }
  })

  it('marks original label text safely after punctuation, combining accents and transliteration', async () => {
    const label = '<b>Љ! Tlačítko / Tlac\u030Ci\u0301tko</b>'
    const wrapper = await mountSuspended(List, {
      props: {
        items: [{ id: 'a', label }, { id: 'b', label: 'Other', alias: 'tlaci' }],
        search: 'tlaci',
        searchConfig: {
          enabled: true,
          highlight: true,
          fuseOptions: { keys: ['label', 'alias'], includeMatches: false },
        },
      },
    })

    try {
      const labels = wrapper.findAll('[data-slot="label"]')
      expect(labels.map(el => el.text())).toContain(label)
      expect(wrapper.find('[data-slot="label"] b').exists()).toBe(false)
      expect(wrapper.findAll('[data-slot="match"]').map(el => el.text())).toEqual(['Tlačí', 'Tlac\u030Ci\u0301'])
      expect(labels.map(el => el.text())).toContain('Other')
    } finally {
      wrapper.unmount()
    }
  })

  it('preserves IDs, source records and order for generated unsorted data', () => {
    const transform = useListItemsTransformer()
    fc.assert(fc.property(fc.uniqueArray(fc.integer(), { maxLength: 50 }), ids => {
      const items = ids.map(id => ({ id, label: `Record ${id}` }))
      const result = transform({ ...options, items, searchConfig: { enabled: false }, sortingConfig: { enabled: false } })
      expect(result).not.toBeInstanceOf(Promise)
      if ('then' in result) {
        throw new Error('Built-in list transforms must finish before rendering')
      }
      expect(result.items.map(item => item.id)).toEqual(ids)
      expect(result.items.map(item => 'ref' in item ? item.ref : undefined)).toEqual(items)
      expect(items).toEqual(ids.map(id => ({ id, label: `Record ${id}` })))
    }))
  })

  it('preserves a custom asynchronous search and propagates its failure to its owner', async () => {
    const transform = useListItemsTransformer()
    const result = transform({
      ...options,
      items: [{ id: 0, label: 'Zero' }],
      searchConfig: { enabled: true, fnc: async () => [{ id: 1, label: 'One' }] },
    })
    expect(await result).toMatchObject({ items: [{ id: 1, label: 'One' }] })
    await expect(transform({
      ...options,
      items: [],
      searchConfig: { enabled: true, fnc: async () => {
        throw new Error('Search unavailable')
      } },
    })).rejects.toThrow('Search unavailable')
  })
})
