import { describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import List from '../List.vue'
import type { IListFetchPayload } from '../types/list-fetch.type'

function createRows(from: number, count: number) {
  return Array.from({ length: count }, (_, idx) => ({ id: from + idx, label: `Row ${from + idx}` }))
}

/**
 * Every failed `loadData.fnc` call is kept in the store, emitted as `error:load` and shown with a retry: in place of
 * "No data" when there are no rows, below the rows when there are
 */
describe('list load errors', () => {
  it('shows the error state with a retry instead of "No data" when the first page fails', async () => {
    let fail = true
    const fnc = vi.fn(async () => {
      if (fail) {
        throw new Error('Server down')
      }

      return { data: createRows(1, 2), count: 2 }
    })
    const wrapper = await mountSuspended(List, { props: { loadData: { fnc } } })

    try {
      await vi.waitFor(() => expect(wrapper.find('[data-slot="load-error"]').exists()).toBe(true))
      expect(wrapper.get('[data-slot="load-error"] [role="alert"]').text()).toBeTruthy()
      expect(wrapper.find('[data-slot="load-error"]').attributes('data-inline')).toBeUndefined()
      expect(wrapper.find('[data-slot="no-data"]').exists()).toBe(false)
      expect(wrapper.emitted('error:load')?.[0]?.[0]).toMatchObject({ message: 'Server down' })

      fail = false
      await wrapper.get('[data-slot="load-error"] button').trigger('click')
      await vi.waitFor(() => expect(wrapper.findAll('[data-slot="label"]')).toHaveLength(2))
      expect(wrapper.find('[data-slot="load-error"]').exists()).toBe(false)
    } finally {
      wrapper.unmount()
    }
  })

  it('keeps the loaded rows when the next page fails and retries that page', async () => {
    let fail = false
    const fnc = vi.fn(async ({ options }: IListFetchPayload) => {
      if (fail) {
        throw new Error('Timeout')
      }

      const from = options?.fetchMore ? (options.items?.length ?? 0) + 1 : 1

      return { data: createRows(from, 3), count: 6 }
    })
    const wrapper = await mountSuspended(List, { props: { loadData: { fnc } } })

    try {
      await vi.waitFor(() => expect(wrapper.findAll('[data-slot="label"]')).toHaveLength(3))
      const store = wrapper.vm.store()

      fail = true
      await store.fetchAndSetData({ isFetchMore: true })
      await flushPromises()
      expect(store.items.value).toHaveLength(3)
      expect(wrapper.get('[data-slot="load-error"]').attributes('data-inline')).toBeDefined()
      expect(wrapper.get('[data-slot="load-error"] [role="alert"]').text()).toBe('More items could not be loaded')
      expect(wrapper.emitted('error:load')).toHaveLength(1)

      fail = false
      await store.retryLoad()
      await flushPromises()
      expect(fnc).toHaveBeenLastCalledWith(expect.objectContaining({
        options: expect.objectContaining({ fetchMore: true }),
      }))
      expect(store.items.value.map((item: IItem) => item.id)).toEqual([1, 2, 3, 4, 5, 6])
      expect(wrapper.find('[data-slot="load-error"]').exists()).toBe(false)
    } finally {
      wrapper.unmount()
    }
  })

  it('reports a failed refresh and a failed remote search through the same state', async () => {
    let fail = false
    const fnc = vi.fn(async () => {
      if (fail) {
        throw new Error('Offline')
      }

      return { data: createRows(1, 2) }
    })
    const wrapper = await mountSuspended(List, { props: { loadData: { fnc, onSearch: true } } })

    try {
      await vi.waitFor(() => expect(wrapper.findAll('[data-slot="label"]')).toHaveLength(2))
      fail = true
      await expect(wrapper.vm.refresh({ reloadData: true })).resolves.toBeUndefined()
      await flushPromises()
      expect(wrapper.emitted('error:load')).toHaveLength(1)

      // The rows stay, the failure shows below them, but it is not a failed next page
      const error = wrapper.get('[data-slot="load-error"]')
      expect(error.attributes('data-inline')).toBeDefined()
      expect(error.get('[role="alert"]').text()).toBe('The items could not be loaded')

      // A request that does not start (no next page to fetch) keeps the failure
      await wrapper.vm.store().fetchAndSetData({ isFetchMore: true })
      await flushPromises()
      expect(wrapper.vm.store().loadError.value).toBeDefined()
      expect(fnc).toHaveBeenCalledTimes(2)

      await wrapper.setProps({ search: 'Row' })
      await vi.waitFor(() => expect(wrapper.emitted('error:load')).toHaveLength(2))
      expect(wrapper.emitted('error:search')).toBeUndefined()
    } finally {
      wrapper.unmount()
    }
  })
})
