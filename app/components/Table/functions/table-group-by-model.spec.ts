// Ported from gentl-solid's `table-group-by-model.test.ts`
import { describe, expect, it } from 'vitest'

import type { ITableGroupColumn, ITableGroupLevel } from '../types/table-group.type'

import {
  tableAddGroupLevel,
  tableGroupKeysOf,
  tableGroupLevelIndex,
  tableGroupPreviewText,
  tableMoveGroupLevel,
  tablePreferredGrouping,
  tableSuggestedBandWidths,
} from './table-group-by-model'
import { tableDefaultGroupings, tableGroupingLabel, tableGroupings, tableResolveGrouping } from './table-groupings'

type Person = { name: string, salary: number | null, started: string | null }

const salary: ITableGroupColumn<Person> = { field: 'salary', dataType: 'number' }
const started: ITableGroupColumn<Person> = { field: 'started', dataType: 'date' }
const name: ITableGroupColumn<Person> = { field: 'name', dataType: 'string' }

const rows: Person[] = [
  { name: 'Anna', salary: 41_000, started: '2024-11-04' },
  { name: 'Bob', salary: 58_500, started: '2024-03-01' },
  { name: 'Cyril', salary: 49_999, started: '2023-12-31' },
  { name: 'Dana', salary: null, started: null },
  { name: 'Eva', salary: 72_000, started: '2024-11-30' },
]

describe('levels', () => {
  const levels: ITableGroupLevel[] = [{ field: 'started', by: 'year' }, { field: 'name' }]

  it('adding skips a field:by already used and stops at maxLevels; the same field with another by is a new level', () => {
    expect(tableAddGroupLevel(levels, { field: 'name', by: 'value' }, 3)).toEqual(levels)
    expect(tableAddGroupLevel(levels, { field: 'started', by: 'month' }, 3)).toHaveLength(3)
    expect(tableAddGroupLevel(levels, { field: 'salary' }, 2)).toEqual(levels)
    expect(tableGroupLevelIndex(levels, 'name', 'value')).toBe(1)
    expect(tableGroupLevelIndex(levels, 'started', 'month')).toBe(-1)
  })

  it('moving clamps to the ends and leaves the list as it was for a move off it', () => {
    expect(tableMoveGroupLevel(levels, 0, 1).map(level => level.field)).toEqual(['name', 'started'])
    expect(tableMoveGroupLevel(levels, 1, 5).map(level => level.field)).toEqual(['started', 'name'])
    expect(tableMoveGroupLevel(levels, 0, -1)).toEqual(levels)
    expect(tableMoveGroupLevel(levels, 4, 0)).toEqual(levels)
  })

  it('the header menu groups a date by year, anything else by its first grouping', () => {
    expect(tablePreferredGrouping(tableDefaultGroupings(started))?.id).toBe('year')
    expect(tablePreferredGrouping(tableDefaultGroupings(name))?.id).toBe('value')
  })
})

describe('group counts and the band preview', () => {
  it('distinct keys of the loaded rows, the empty group counted once', () => {
    const year = tableResolveGrouping(started, 'year')!
    expect(tableGroupKeysOf(rows, { column: started, grouping: year, timeZone: 'UTC' })).toEqual(['2024', '2023', null])
    const month = tableResolveGrouping(started, 'month')!
    expect(tableGroupKeysOf(rows, { column: started, grouping: month, timeZone: 'UTC' })).toHaveLength(4)
    const letter = tableResolveGrouping(name, 'firstLetter')!
    expect(tableGroupKeysOf(rows, { column: name, grouping: letter, timeZone: 'UTC' })).toHaveLength(5)
  })

  it('the preview lists the first bands in order, then an ellipsis; no empty group', () => {
    const bands = tableGroupings.bands(10_000)
    const keys = tableGroupKeysOf(rows, { column: salary, grouping: bands, timeZone: 'UTC' })
    expect(keys).toHaveLength(4)
    expect(tableGroupPreviewText(keys, bands, { column: salary, locale: 'en' })).toBe(
      '40,000–49,999 · 50,000–59,999 · 70,000–79,999',
    )
    expect(tableGroupPreviewText(keys, bands, { column: salary, locale: 'en', count: 2 })).toBe(
      '40,000–49,999 · 50,000–59,999 …',
    )
  })
})

describe('grouping names', () => {
  it('built-ins take their names from the translations; a copy of one, or a custom grouping, keeps its own label', () => {
    const messages: Record<string, string> = {
      'table.granularity.value': 'Hodnota',
      'table.granularity.year': 'Rok',
      'table.granularity.bands': 'Pásma po {n}',
      'table.granularity.bandsFrom': 'Pásma po {n} od {start}',
    }
    const translate = (key: string, params: Record<string, unknown> = {}) =>
      Object.entries(params).reduce((text, [param, value]) => text.replace(`{${param}}`, String(value)), messages[key] ?? key)

    expect(tableGroupingLabel(tableResolveGrouping(started, 'year')!, translate)).toBe('Rok')
    expect(tableGroupingLabel(tableGroupings.bands(25_000), translate, 'cs')).toBe('Pásma po 25\u00A0000')
    expect(tableGroupingLabel({ ...tableGroupings.value, label: 'Status' }, translate)).toBe('Status')
    expect(tableGroupingLabel(tableGroupings.bands({ edges: [10], label: () => 'Salary band' }), translate)).toBe(
      'Salary band',
    )
  })
})

describe('tableSuggestedBandWidths', () => {
  it('round widths for at most 10 and at most 4 bands of the range, empty values skipped', () => {
    expect(tableSuggestedBandWidths([41_000, 58_500, 49_999, null, 72_000])).toEqual([5_000, 10_000])
    expect(tableSuggestedBandWidths([38_000, 89_999])).toEqual([10_000, 20_000])
  })

  it('whole numbers get whole widths above 1 only, so a small range may get none', () => {
    expect(tableSuggestedBandWidths([0, 100])).toEqual([10, 25])
    expect(tableSuggestedBandWidths([0, 3])).toEqual([])
    expect(tableSuggestedBandWidths([0, 12])).toEqual([2, 5])
    expect(tableSuggestedBandWidths([0, 9])).toEqual([])
  })

  it('decimals get decimal widths, written as the width they name', () => {
    expect(tableSuggestedBandWidths([0.1, 0.95])).toEqual([0.1, 0.25])
    expect(tableSuggestedBandWidths([0, 0.2])).toEqual([0.02, 0.05])
  })

  it('nothing without two distinct finite numbers', () => {
    expect(tableSuggestedBandWidths([])).toEqual([])
    expect(tableSuggestedBandWidths([5, 5, null])).toEqual([])
    expect(tableSuggestedBandWidths(['a', true, Number.NaN, 4])).toEqual([])
  })
})
