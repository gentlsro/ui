import { describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import List from '../List.vue'

describe('list data contracts', () => {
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
})
