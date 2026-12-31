import 'temporal-polyfill/global'
import { describe, expect, it } from 'vitest'
import { PivotItem } from '../models/pivot-item.model'
import { pivotTransformDataCore } from './pivot-transform-data-core'
import { serializePivotTransformWorkerPayload } from './pivot-transform-worker-payload'
import { addPivotConfigurationField, getPivotGroupingOptions } from './pivot-configuration-grouping'
import { removePivotConfigurationRole } from './pivot-configuration-draft'
import { getPivotGroupLabel, getPivotItemKey } from './pivot-grouping'
import { getPivotConfigurationChangeCount } from './pivot-configuration-meta'

/**
 * A field grouped by a part of its value (`by`), as the Table's levels. Failure modes, written before the code:
 *  G1 two levels of one date group by the same thing (both by day);
 *  G2 months, weekdays and bands sort as text ("10" before "2");
 *  G3 a date near midnight lands in the wrong month for the display zone;
 *  G4 a month under its quarter repeats the year, or alone leaves it out;
 *  G5 empty values break the grouping or read as "null";
 *  G6 `by` gets lost on the way to the worker, so large pivots group differently from small ones;
 *  G7 a field without `by`, or with one its type does not have, changes how it groups today;
 *  G8 in the drawer, adding a date again only moves it; removing one copy removes the other or leaves an unused one.
 * Rerun: vp test run packages/UI/app/components/Pivot/functions/pivot-grouping.spec.ts
 */

type Row = { on: string | null, at?: string, name?: string, price?: number, amount: number }

function item(field: keyof Row, dataType: string, by?: string, usage: PivotItem<Row>['usage'] = {}) {
  return new PivotItem<Row>({ field, dataType: dataType as never, by, usage })
}

const values = [{ measureId: 'sum', field: 'amount' as const, summaryType: 'SUM' as never, widthResolved: '1px', _label: 'Sum' }]

function paths(data: Row[], rows: PivotItem<Row>[], timeZone = 'Europe/Prague') {
  return pivotTransformDataCore<Row>({ data, rows, columns: [], values, locale: 'en-US', groupKeys: { timeZone } })
    .data
    .filter(row => row.rowItem.kind === 'data')
    .map(row => row.groupPath)
    // (a level's own group rows come with the rows below them)
    .filter(path => path.length === rows.length)
}

const day = (on: string | null) => ({ on, amount: 1 })

describe('grouping a field by a part of its value', () => {
  const data = [day('2026-10-02'), day('2026-02-01'), day('2026-11-30'), day('2025-12-31'), day(null)]

  it('groups two levels of one date differently (G1)', () => {
    expect(paths(data, [item('on', 'date', 'quarter'), item('on', 'date', 'month')])).toEqual([
      ['', ''],
      ['2025-Q4', '2025-12'],
      ['2026-Q1', '2026-02'],
      ['2026-Q4', '2026-10'],
      ['2026-Q4', '2026-11'],
    ])
  })

  it('sorts repeating parts and bands by number, letters by the locale (G2)', () => {
    expect(paths(data, [item('on', 'date', 'monthOfYear')])).toEqual([[''], ['2'], ['10'], ['11'], ['12']])

    const priced = [1000, 20, 350].map(price => ({ on: null, price, amount: 1 }))
    expect(paths(priced, [item('price', 'number', 'band:100')])).toEqual([['0'], ['300'], ['1000']])

    const named = ['čaj', 'Voda', 'Cola', 'cukr'].map(name => ({ on: null, name, amount: 1 }))
    expect(paths(named, [item('name', 'string', 'firstLetter')])).toEqual([['C'], ['Č'], ['V']])
  })

  it('reads timestamps in the display zone (G3)', () => {
    const late = [{ on: null, at: '2026-01-31T23:30:00Z', amount: 1 }]

    expect(paths(late, [item('at', 'datetime', 'month')])).toEqual([['2026-02']])
    expect(paths(late, [item('at', 'datetime', 'month')], 'UTC')).toEqual([['2026-01']])
  })

  it('labels a level without what the level above says (G4, G5)', () => {
    const quarter = item('on', 'date', 'quarter')
    const month = item('on', 'date', 'month')
    const label = (fields: PivotItem<Row>[], level: number, key: string) =>
      getPivotGroupLabel({ fields, level, key, locale: 'en-US' })

    expect(label([month], 0, '2026-10')).toBe('October 2026')
    expect(label([quarter, month], 1, '2026-10')).toBe('October')
    expect(label([quarter, month], 0, '2026-Q4')).toBe('Q4 2026')
    expect(label([item('on', 'date', 'dayOfWeek')], 0, '1')).toBe('Monday')
    expect(label([item('price', 'number', 'band:100')], 0, '300')).toBe('300–399')
    expect(label([month], 0, '')).toBe('')
  })

  it('keeps a field without `by`, or with one its type lacks, as it is today (G7)', () => {
    const today = paths(data, [item('on', 'date')])

    expect(today[1]).toEqual([String(Temporal.PlainDate.from('2025-12-31').toZonedDateTime('Europe/Prague').epochMilliseconds)])
    expect(paths(data, [item('on', 'date', 'nonsense')])).toEqual(today)
    expect(getPivotGroupLabel({ fields: [item('on', 'date')], level: 0, key: today[1]![0]! })).toBeUndefined()
    expect(getPivotItemKey(item('on', 'date'))).toBe('on')
  })

  it('sends `by` to the worker (G6)', () => {
    const rows = [item('on', 'date', 'quarter')]
    const columns = [item('on', 'date', 'month')]
    const sent = serializePivotTransformWorkerPayload<Row>({ data, rows, columns, values })

    expect([sent.rows[0]!.by, sent.columns[0]!.by]).toEqual(['quarter', 'month'])
  })
})

describe('one field several times in the configuration (G8)', () => {
  function add(items: PivotItem<Row>[], field: keyof Row, role: 'row' | 'column') {
    addPivotConfigurationField({
      items,
      item: items.find(entry => entry.field === field)!,
      role,
      index: items.filter(entry => entry.usage[role]).length,
      data: [{ on: null, price: 5, amount: 1 }, { on: null, price: 905, amount: 1 }],
    })
  }

  const used = (items: PivotItem<Row>[], role: 'row' | 'column') => items
    .filter(entry => entry.usage[role])
    .toSorted((a, b) => a.usage[role]!.index - b.usage[role]!.index)
    .map(getPivotItemKey)

  it('adds a date again with its next grouping, in the same list or the other one', () => {
    const items = [item('on', 'date'), item('amount', 'number')]
    add(items, 'on', 'row')
    add(items, 'on', 'row')
    add(items, 'on', 'column')

    expect(used(items, 'row')).toEqual(['on:quarter', 'on:month'])
    expect(used(items, 'column')).toEqual(['on:week'])
  })

  it('puts a text in rows and columns as one entry, and its first letters when added to a list again', () => {
    const items = [item('name', 'string')]
    add(items, 'name', 'row')
    add(items, 'name', 'column')
    expect(items).toHaveLength(1)

    add(items, 'name', 'row')
    expect(used(items, 'row')).toEqual(['name', 'name:firstLetter'])
  })

  it('drops a copy that is no longer used and keeps the other', () => {
    const items = [item('on', 'date')]
    add(items, 'on', 'row')
    add(items, 'on', 'row')
    removePivotConfigurationRole({ items, item: items[0]!, role: 'row' })
    expect(items.map(getPivotItemKey)).toEqual(['on:month'])

    removePivotConfigurationRole({ items, item: items[0]!, role: 'row' })
    expect(items).toHaveLength(1)
  })

  it('offers the groupings of the type, numbers with bands from the data', () => {
    const ids = (entry: PivotItem<Row>) => getPivotGroupingOptions(entry, [{ on: null, price: 5, amount: 1 }, { on: null, price: 905, amount: 1 }]).map(option => option.id)

    expect(ids(item('on', 'date'))).toEqual(['year', 'quarter', 'month', 'week', 'day', 'quarterOfYear', 'monthOfYear', 'dayOfWeek'])
    expect(ids(item('price', 'number'))[0]).toBe('value')
    expect(ids(item('price', 'number')).slice(1).every(id => id.startsWith('band:'))).toBe(true)
    expect(ids(item('price', 'number')).length).toBeGreaterThan(1)
    expect(ids(item('name', 'boolean'))).toEqual(['value'])
  })

  it('counts a changed grouping as a change', () => {
    const count = (by: string) => getPivotConfigurationChangeCount({
      appliedItems: [item('on', 'date', 'month', { row: { index: 0 } })],
      draftItems: [item('on', 'date', by, { row: { index: 0 } })],
      appliedValuesOnRows: false,
      draftValuesOnRows: false,
    })

    expect(count('month')).toBe(0)
    expect(count('year')).toBeGreaterThan(0)
  })
})
