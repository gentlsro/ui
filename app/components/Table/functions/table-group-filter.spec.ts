import { describe, expect, it } from 'vitest'

import { tableResolveGrouping } from './table-groupings'

describe('tableGroupFilter through the shipped filterData', () => {
  it('finds a Prague month\'s rows near midnight, and only them', async () => {
    const { filterData } = await import('#layers/utilities/app/functions/filter-data')
    const rows = [
      { id: 1, started: '2024-10-31T22:30:00Z' }, // October 31, 23:30 in Prague
      { id: 2, started: '2024-10-31T23:30:00Z' }, // November 1, 00:30 in Prague
      { id: 3, started: '2024-11-30T22:30:00Z' }, // November 30, 23:30 in Prague
      { id: 4, started: '2024-11-30T23:30:00Z' }, // December 1, 00:30 in Prague
      { id: 5, started: null },
    ]
    const column = { field: 'started', dataType: 'datetime' as const }
    const filters = tableResolveGrouping(column, 'month')!.toFilter!('2024-11', column, { timeZone: 'Europe/Prague' })
    const found = filterData({ data: rows, filters: filters as never, normalizeText: (text: string) => text, timeZone: 'Europe/Prague' })

    expect(found.map(row => row.id)).toEqual([2, 3])

    const empty = tableResolveGrouping(column, 'month')!.toFilter!(null, column, { timeZone: 'Europe/Prague' })

    expect(filterData({ data: rows, filters: empty as never, normalizeText: (text: string) => text }).map(row => row.id))
      .toEqual([5])
  })
})
