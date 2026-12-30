import { mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import { expect, it, onTestFinished } from 'vitest'

import { ComparatorEnum } from '$comparatorEnum'
import { useTableStore } from './stores/table.store'
import TableFilterChip from './TableFilterChip.vue'

async function mountChip(column: Record<string, unknown>, value: unknown) {
  // Filters made in the header carry the column's `format`
  const filter = new FilterItem({ field: 'status', format: column.format, value, comparator: ComparatorEnum.EQUAL } as any)
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      useTableStore({ tableProps: { rows: [], columns: [{ field: 'status', label: 'Status', ...column }] } as any })

      return () => h(TableFilterChip, { filter })
    },
  }))
  onTestFinished(() => wrapper.unmount())

  return wrapper.text()
}

it('shows the value of a filter whose column formats its cells from the row', async () => {
  expect(await mountChip({ format: (row: any) => row.status.name.toUpperCase() }, 'open')).toContain('open')
  expect(await mountChip({ format: (row: any) => row.status?.name }, 'open')).toContain('open')
})

it('formats the value with a column format that needs the value only', async () => {
  expect(await mountChip({ format: (_row: any, value: string) => `<${value}>` }, 'open')).toContain('<open>')
})
