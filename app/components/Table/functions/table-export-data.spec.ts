import { expect, it, vi } from 'vitest'

import { TableColumn } from '../models/table-column.model'
import { tableExportData } from './table-export-data'

it('exports every column, also those that share a label', async () => {
  const fnc = vi.fn()
  const columns = [
    { field: 'customer', label: 'Name' },
    { field: 'contact', label: 'Name' },
    { field: 'alias', label: 'Name (2)' },
  ].map(column => new TableColumn(column as any))

  await tableExportData({
    rows: [{ customer: 'Acme', contact: 'Jana', alias: 'A' }],
    columns,
    filename: 'people',
    exportDefinition: { id: 'json', icon: '', label: 'JSON', fnc },
  })

  expect(fnc).toHaveBeenCalledWith({
    fileName: 'people',
    data: [{ 'Name': 'Acme', 'Name (2)': 'Jana', 'Name (2) (2)': 'A' }],
  })
})
