import { mountSuspended } from '@nuxt/test-utils/runtime'
import { expect, it } from 'vitest'
import Table from './Table.vue'

it('keeps restored page sizes local to each table sharing the same settings', async () => {
  const paginationConfig = reactive({ enabled: true, pageSize: 25, options: [10, 25, 50, 100] })
  const props = {
    paginationConfig,
    storageKey: null,
    noState: true,
    modifiers: { useUrl: false },
    autoFit: { onInit: false },
  }
  const first = await mountSuspended(Table, { props })
  const second = await mountSuspended(Table, { props })

  try {
    first.vm.applyQueryParams({ params: 'take=100' })
    await nextTick()
    expect(first.vm.getFetchPayload().tableData.pagination.take).toBe(100)
    expect(paginationConfig.pageSize).toBe(25)
    expect(second.vm.getFetchPayload().tableData.pagination.take).toBe(25)

    paginationConfig.options = [25, 50, 100]
    await nextTick()
    expect(first.vm.getFetchPayload().tableData.pagination.take).toBe(100)

    paginationConfig.pageSize = 50
    await nextTick()
    expect(first.vm.getFetchPayload().tableData.pagination.take).toBe(50)
    expect(second.vm.getFetchPayload().tableData.pagination.take).toBe(50)
  } finally {
    first.unmount()
    second.unmount()
  }
})
