import { expect, it, vi } from 'vitest'
import { useNuxtApp } from '#app'
import { TableColumn } from '../models/table-column.model'

it('measures a legacy column on demand and removes the temporary cells', async () => {
  const { $legacyTableMeasurements: host } = useNuxtApp()
  const col = new TableColumn({ field: 'name', label: 'Name' })
  const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return new DOMRect(0, 0, this.textContent?.trim().length ?? 0, 20)
  })

  try {
    expect(await host.getHeaderWidth(col)).toBe(4)
    expect(await host.getCellWidth({ col, row: { name: 'Praha' } })).toBe(5)
    expect(document.querySelector('[data-table-measurement]')).toBeNull()
  } finally {
    rect.mockRestore()
  }
})
