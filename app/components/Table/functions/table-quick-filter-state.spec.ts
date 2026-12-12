import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it, onTestFinished } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import TableQuickFilterRange from '../TableQuickFilterRange.vue'
import { TableColumn } from '../models/table-column.model'
import { useTableStore } from '../stores/table.store'
import { tableApplyLayout } from './table-apply-layout'
import { tableLayoutQuickFilters } from './table-quick-filter-state'

describe('quick filter persistence', () => {
  it('distinguishes an empty bar from legacy or malformed layouts', () => {
    expect(tableLayoutQuickFilters('select=city')).toBeUndefined()
    expect(tableLayoutQuickFilters('quickFilters=invalid')).toBeUndefined()
    expect(tableLayoutQuickFilters('quickFilters=[1]')).toBeUndefined()
    expect(tableLayoutQuickFilters('quickFilters=[]')).toEqual([])
    const fields = encodeURIComponent(JSON.stringify(['a&b', 'c+d', 'a&b']))
    expect(tableLayoutQuickFilters(`select=city&quickFilters=${fields}`)).toEqual(['a&b', 'c+d'])
  })

  it.each([
    { noState: false, autoSaveSchema: true, enabled: true },
    { noState: true, autoSaveSchema: true, enabled: false },
    { noState: false, autoSaveSchema: false, enabled: false },
  ])('respects noState=$noState and autoSaveSchema=$autoSaveSchema', async ({ noState, autoSaveSchema, enabled }) => {
    const storageKey = 'test.table.quickFilters'
    const quickFilters = ref<readonly string[]>(['city'])
    localStorage.setItem(storageKey, JSON.stringify({
      columns: [],
      layouts: [],
      queryBuilder: [{ id: 'stored', isGroup: true, condition: 'AND', path: '0', children: [] }],
      queryParams: '',
      customData: {},
      quickFilters: ['name'],
    }))
    let store!: ReturnType<typeof useTableStore>
    const host = await mountSuspended(defineComponent({
      setup() {
        store = useTableStore({
          storageKey,
          quickFilters,
          tableProps: {
            columns: [new TableColumn({ field: 'city' }), new TableColumn({ field: 'name' })],
            features: ['quickFilters'],
            noState,
            modifiers: { autoSaveSchema, useUrl: false },
          },
        })

        return () => null
      },
    }))
    onTestFinished(() => {
      host.unmount()
      localStorage.removeItem(storageKey)
    })

    expect(store.queryBuilder.value[0]?.id === 'stored').toBe(enabled)
    expect(quickFilters.value).toEqual(enabled ? ['name'] : ['city'])
    quickFilters.value = []
    await nextTick()
    expect(JSON.parse(localStorage.getItem(storageKey)!).quickFilters).toEqual(enabled ? [] : ['name'])
    tableApplyLayout({ getStore: () => store, layout: { id: 'old', name: 'Old', schema: 'select=city' } })
    expect(quickFilters.value).toEqual([])
    tableApplyLayout({ getStore: () => store })
    expect(quickFilters.value).toEqual(['city'])
    expect(store.internalColumns.value.filter(col => !col.hidden).map(col => col.field)).toEqual(['city', 'name'])
  })

  it('starts fresh for an unused key and restores pins on switching back', async () => {
    const storageKey = ref('test.quick.a')
    const quickFilters = ref<readonly string[]>(['city'])
    const host = await mountSuspended(defineComponent({
      setup() {
        useTableStore({
          storageKey,
          quickFilters,
          tableProps: { columns: [], features: ['quickFilters'], modifiers: { autoSaveSchema: true, useUrl: false } },
        })

        return () => null
      },
    }))
    onTestFinished(() => {
      host.unmount()
      localStorage.removeItem('test.quick.a')
      localStorage.removeItem('test.quick.b')
    })
    quickFilters.value = ['name']
    await nextTick()
    storageKey.value = 'test.quick.b'
    await nextTick()
    expect(quickFilters.value).toEqual(['city'])
    storageKey.value = 'test.quick.a'
    await nextTick()
    expect(quickFilters.value).toEqual(['name'])
  })

  it('discards an old range response after search changes', async () => {
    const first = Promise.withResolvers<number[]>()
    const second = Promise.withResolvers<number[]>()
    const column = new TableColumn({
      field: 'salary',
      dataType: 'currency',
      getRangeValues: ({ search }) => search ? second.promise : first.promise,
    })
    let store!: ReturnType<typeof useTableStore>
    const host = await mountSuspended(defineComponent({
      setup() {
        store = useTableStore({ tableProps: { columns: [column], modifiers: { useUrl: false } } })

        return () => h(TableQuickFilterRange, { column })
      },
    }))
    onTestFinished(() => host.unmount())
    store.search.value = 'Engineering'
    await nextTick()
    second.resolve([55])
    await second.promise
    await nextTick()
    expect(host.get('[data-slot="range-count"]').text()).toBe('1 / 1')
    first.resolve([55, 60, 75])
    await first.promise
    await nextTick()
    expect(host.get('[data-slot="range-count"]').text()).toBe('1 / 1')
  })
})
