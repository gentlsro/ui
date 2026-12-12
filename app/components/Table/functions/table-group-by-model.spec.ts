// Ported from gentl-solid's `table-group-by-model.test.ts`
import { describe, expect, it } from 'vitest'

import type { ITableGroupLevel } from '../types/table-group.type'

import {
  tableAddGroupLevel,
  tableGroupLevelIndex,
  tableSuggestedBandWidths,
} from './table-group-by-model'

describe('levels', () => {
  const levels: ITableGroupLevel[] = [{ field: 'started', by: 'year' }, { field: 'name' }]

  it('adding skips a field:by already used and stops at maxLevels; the same field with another by is a new level', () => {
    expect(tableAddGroupLevel(levels, { field: 'name', by: 'value' }, 3)).toEqual(levels)
    expect(tableAddGroupLevel(levels, { field: 'started', by: 'month' }, 3)).toHaveLength(3)
    expect(tableAddGroupLevel(levels, { field: 'salary' }, 2)).toEqual(levels)
    expect(tableGroupLevelIndex(levels, 'name', 'value')).toBe(1)
    expect(tableGroupLevelIndex(levels, 'started', 'month')).toBe(-1)
  })
})

describe('tableSuggestedBandWidths', () => {
  it('decimals get decimal widths, written as the width they name', () => {
    expect(tableSuggestedBandWidths([0.1, 0.95])).toEqual([0.1, 0.25])
    expect(tableSuggestedBandWidths([0, 0.2])).toEqual([0.02, 0.05])
  })
})
