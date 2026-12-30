import { mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent } from 'vue'
import { expect, it, onTestFinished, vi } from 'vitest'

import type { ITableProps } from '../types/table-props.type'
import { TableColumn } from '../models/table-column.model'
import { useTableStore } from './table.store'

const all = Array.from({ length: 25 }, (_, index) => ({ id: index + 1 }))

/** A store over a source of `all`, whose answer `respond` shapes */
async function setupStore(options: {
  respond: (page: IItem[], skip: number) => unknown
  source?: (payload: { skip: number, take: number }) => IItem[]
  props?: ITableProps<any>
}) {
  const { respond, source = ({ skip, take }) => all.slice(skip, skip + take), props } = options
  const fnc = vi.fn(async (payload: any) => {
    const { pagination } = payload.tableData

    return respond(source(pagination), pagination.skip)
  })
  let store!: ReturnType<typeof useTableStore>
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      store = useTableStore({
        tableProps: {
          columns: [new TableColumn({ field: 'id' })],
          loadData: { fnc, payloadKey: 'data' } as any,
          paginationConfig: { enabled: false, pageSize: 10 },
          noState: true,
          rowsLimit: 1000,
          modifiers: { useUrl: false },
          ...props,
        } as ITableProps<any>,
      })

      return () => null
    },
  }))
  onTestFinished(() => wrapper.unmount())
  await store.fetchAndSetData({ force: true })

  return { store, fnc }
}

it('loads every row while scrolling when the source does not count them', async () => {
  const { store } = await setupStore({ respond: data => ({ data }) })

  expect(store.hasMore.value).toBe(true)
  expect(store.isTotalUnknown.value).toBe(true)

  await store.fetchAndSetData({ isFetchMore: true })
  await store.fetchAndSetData({ isFetchMore: true })

  expect(store.rows.value.map(row => row.id)).toEqual(all.map(row => row.id))
  expect(store.totalRows.value).toBe(25)
  expect(store.hasMore.value).toBe(false)
  expect(store.isTotalUnknown.value).toBe(false)
})

it('stops at a source that ignores the page, without rows twice', async () => {
  const { store } = await setupStore({ respond: data => ({ data }), source: () => all.slice(0, 10) })

  await store.fetchAndSetData({ isFetchMore: true })
  expect(store.rows.value).toHaveLength(10)
  expect(store.hasMore.value).toBe(false)

  const { store: whole } = await setupStore({ respond: data => ({ data }), source: () => all })
  expect(whole.hasMore.value).toBe(false)
  expect(whole.totalRows.value).toBe(25)
})

it('offers the next page of uncounted rows until the last one', async () => {
  const { store } = await setupStore({ respond: data => ({ data }), props: { paginationConfig: { enabled: true, pageSize: 10 } } })

  expect(store.totalPages.value).toBe(2)
  store.currentPage.value = 2
  await store.fetchAndSetData({ force: true })
  expect(store.totalPages.value).toBe(3)
  store.currentPage.value = 3
  await store.fetchAndSetData({ force: true })
  expect(store.totalPages.value).toBe(3)
  expect(store.totalRows.value).toBe(25)
})

it('keeps the count of a source that sends it only with the first page, until the query changes', async () => {
  const { store } = await setupStore({ respond: (data, skip) => skip ? { data } : { data, count: 21 } })

  await store.fetchAndSetData({ isFetchMore: true })
  expect(store.totalRows.value).toBe(21)
  expect(store.hasMore.value).toBe(true)

  const { store: once } = await setupStore({ respond: (() => {
    let calls = 0

    return (data: IItem[]) => calls++ ? { data } : { data, count: 500 }
  })() })
  expect(once.totalRows.value).toBe(500)
  once.search.value = 'x'
  await once.fetchAndSetData({ force: true })
  expect(once.totalRows.value).toBe(10)
})

it('keeps a total the host sets itself', async () => {
  const { store } = await setupStore({
    respond: data => ({ data }),
    props: {
      loadData: {
        payloadKey: 'data',
        fnc: async () => ({ data: all.slice(0, 10), meta: 25 }),
        onFetch: ({ res, getStore }: any) => {
          getStore().totalRows.value = res.meta

          return res
        },
      },
    } as any,
  })

  expect(store.totalRows.value).toBe(25)
  expect(store.isTotalUnknown.value).toBe(false)
})
