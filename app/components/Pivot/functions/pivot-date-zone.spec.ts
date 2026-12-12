import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type * as GroupKeyModule from './pivot-group-key'

// The machine zone the scenarios need; Node applies a changed `TZ` to later Date calls
const ORIGINAL_TZ = process.env.TZ
process.env.TZ = 'Europe/Prague'

let groupKey: typeof GroupKeyModule

beforeAll(async () => {
  groupKey = await import('./pivot-group-key')
})

afterAll(() => {
  // Assigning `undefined` would set the zone named "undefined"
  if (ORIGINAL_TZ === undefined) {
    delete process.env.TZ
  } else {
    process.env.TZ = ORIGINAL_TZ
  }
})

const LATE_EVENING_UTC = '2026-01-01T23:30:00.000Z'

function dayKey(value: unknown, options?: GroupKeyModule.IPivotGroupKeyOptions, dataType = 'date') {
  return groupKey.createPivotGroupKeyResolver<any>('day', dataType as any, options)({ day: value })
}

describe('pivot date group keys in a zone', () => {
  it('starts the day of an instant at midnight in the grouping zone', () => {
    expect(dayKey(LATE_EVENING_UTC, { timeZone: 'UTC' })).toBe(String(Date.parse('2026-01-01T00:00:00Z')))
    expect(dayKey(LATE_EVENING_UTC, { timeZone: 'Europe/Prague' })).toBe(String(Date.parse('2026-01-01T23:00:00Z')))
    expect(dayKey(LATE_EVENING_UTC, { timeZone: 'Pacific/Auckland' })).toBe(String(Date.parse('2026-01-01T11:00:00Z')))
  })
})
