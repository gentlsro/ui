import { describe, expect, it } from 'vitest'
import { isProxy, markRaw, reactive } from 'vue'

import { TableColumn } from '../models/table-column.model'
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
})
