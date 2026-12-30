import { describe, expect, it } from 'vitest'
import { isProxy, markRaw, reactive } from 'vue'
import { ComparatorEnum } from '$comparatorEnum'

import type { ITableStateColumn } from '../types/table-state-column.type'
import { TableColumn } from '../models/table-column.model'
import { getStateColumnData } from './get-state-column-data'
import { tableMergeColumns } from './table-merge-columns'

describe('table merge columns', () => {
  it('keeps column components as raw references while merging the rest', () => {
    const editor = markRaw({ name: 'PropsEditor', setup: () => ({}) })
    // Consumers that keep columns in a ref() hand over reactive, unmarked components.
    const display = { name: 'PropsDisplay', setup: () => ({}) }
    const [column] = tableMergeColumns({
      apiColumns: [{
        field: 'name',
        editComponent: { component: { name: 'ApiEditor', props: { api: {} } }, props: { size: 'sm' } },
      }],
      propsColumns: reactive<unknown[]>([new TableColumn({
        field: 'name',
        editComponent: { component: editor },
        displayComponent: { component: display },
      })]) as TableColumn<any>[],
    })

    expect(column?.editComponent?.component).toBe(editor)
    expect(column?.displayComponent?.component).toBe(display)
    expect(column?.editComponent?.props).toEqual({ size: 'sm' })
    const store = reactive([column])
    expect(isProxy(store[0]?.editComponent?.component)).toBe(false)
    expect(isProxy(store[0]?.displayComponent?.component)).toBe(false)
  })

  describe('saved sort', () => {
    const column = (sort: Partial<TableColumn>) => new TableColumn({ field: 'name', ...sort })

    function merge(defaults: Partial<TableColumn>, saved: ITableStateColumn) {
      const [merged] = tableMergeColumns({
        propsColumns: [column(defaults)],
        // (as read from the storage)
        stateColumns: [JSON.parse(JSON.stringify(saved))],
      })

      return [merged!.sort, merged!.sortOrder]
    }

    it('keeps a default sort cleared', () => {
      expect(merge({ sort: 'asc', sortOrder: 1 }, getStateColumnData(column({})))).toEqual([undefined, undefined])
    })

    it('replaces the default sort', () => {
      expect(merge({ sort: 'asc', sortOrder: 1 }, getStateColumnData(column({ sort: 'desc', sortOrder: 2 })))).toEqual(['desc', 2])
    })

    it('leaves the default sort when the saved column has none', () => {
      expect(merge({ sort: 'asc', sortOrder: 1 }, { field: 'name', width: '100px' } as ITableStateColumn)).toEqual(['asc', 1])
    })
  })

  describe('saved filters', () => {
    const query = () => ({ id: 1 })
    const filter = (value: unknown, rest: IItem = {}) => new FilterItem({ field: 'status', comparator: ComparatorEnum.IN, value, ...rest } as any)

    function merge(defaults: FilterItem<any>[], saved?: FilterItem<any>[]) {
      const column = new TableColumn({ field: 'status', filters: defaults })
      const [merged] = tableMergeColumns({
        propsColumns: [column],
        // (as read from the storage)
        stateColumns: saved && [JSON.parse(JSON.stringify(getStateColumnData(new TableColumn({ field: 'status', filters: saved }))))],
      })

      return { column, filters: merged!.filters }
    }

    it('replace the values of the default filters', () => {
      const { column, filters } = merge([filter(['b', 'c'], { customDbQueryFnc: query })], [filter(['a'])])

      expect(filters.map(item => item.value)).toEqual([['a']])
      expect(filters[0]!.customDbQueryFnc).toBe(query)
      // The app's own column stays as it was
      expect(column.filters[0]!.value).toEqual(['b', 'c'])
    })

    it('keep a default filter removed, but not one the user cannot remove', () => {
      expect(merge([filter(['b'])], []).filters).toEqual([])
      expect(merge([filter(['b'], { nonInteractive: true })], []).filters.map(item => item.value)).toEqual([['b']])
      expect(merge([filter(['b'], { nonInteractive: true })], [filter(['b'], { nonInteractive: true })]).filters).toHaveLength(1)
    })

    it('are not there on the first visit: the default filters apply', () => {
      expect(merge([filter(['b']), filter(['c'], { comparator: ComparatorEnum.NOT_IN })]).filters.map(item => item.value)).toEqual([['b'], ['c']])
    })

    it('leave the filters of an API column to a props column without any', () => {
      const [merged] = tableMergeColumns({
        apiColumns: [{ field: 'status', filters: [filter(['a'])] }],
        propsColumns: [new TableColumn({ field: 'status' })],
      })

      expect(merged!.filters.map(item => item.value)).toEqual([['a']])
    })
  })
})
