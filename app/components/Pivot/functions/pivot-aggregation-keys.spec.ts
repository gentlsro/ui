import type * as PivotTransformModule from './pivot-transform-data-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getPivotValueCells } from './pivot-spec-cells'

// The date keys below are UTC day starts, and `getDateSimpleValue` returns the
// local day start, so pin the timezone.
const ORIGINAL_TZ = process.env.TZ
process.env.TZ = 'UTC'

const summary = {
  SUM: 'SUM' as SummaryEnum,
  COUNT: 'COUNT' as SummaryEnum,
  AVERAGE: 'AVERAGE' as SummaryEnum,
  MEDIAN: 'MEDIAN' as SummaryEnum,
}

let transformModule: typeof PivotTransformModule

beforeAll(async () => {
  transformModule = await import('./pivot-transform-data-core')
})

afterAll(() => {
  if (ORIGINAL_TZ === undefined) {
    delete process.env.TZ
  } else {
    process.env.TZ = ORIGINAL_TZ
  }
})

function rowField(field: string, dataType = 'string') {
  return {
    field,
    dataType,
    minWidth: 100,
    width: '120px',
    widthResolved: '120px',
    resizable: true,
  } as any
}

function valueField(field: string, summaryType = summary.SUM, measureId = `${field}-${summaryType}`) {
  return {
    measureId,
    field,
    summaryType,
    widthResolved: '80px',
    _label: measureId,
  } as any
}

function transform(payload: {
  data: IItem[]
  rows: any[]
  columns?: any[]
  values: any[]
}) {
  return transformModule.pivotTransformDataCore({
    columns: [],
    ...payload,
  } as any)
}

function getDataRow(result: ReturnType<typeof transform>, groupPath: string[]) {
  return result.data.find(item => {
    return item.rowItem.kind === 'data'
      && item.groupPath.length === groupPath.length
      && item.groupPath.every((key, index) => key === groupPath[index])
  })
}

function getRowByKind(result: ReturnType<typeof transform>, kind: string, groupPath: string[] = []) {
  return result.data.find(item => {
    return item.rowItem.kind === kind
      && item.groupPath.every((key, index) => key === groupPath[index])
      && item.groupPath.length === groupPath.length
  })
}

function getCell(
  result: ReturnType<typeof transform>,
  row: ReturnType<typeof getDataRow>,
  predicate: (cell: any) => boolean,
) {
  return row ? getPivotValueCells(result, row).find(predicate) : undefined
}

describe('pivot aggregation keys', () => {
  it('resolves dotted field paths for rows, columns, and values', () => {
    const result = transform({
      data: [
        { meta: { group: 'A', period: 'Q1' }, stats: { amount: 3 } },
        { meta: { group: 'A', period: 'Q1' }, stats: { amount: 4 } },
      ],
      rows: [rowField('meta.group')],
      columns: [{ field: 'meta.period' }],
      values: [valueField('stats.amount')],
    })

    const cell = getCell(result, getDataRow(result, ['A']), cell => cell.columnPath[0] === 'Q1')

    expect(cell).toMatchObject({ aggregated: 7, hasValue: true })
  })

  it('aggregates subtotals, grand totals, and empty intersections', () => {
    const result = transform({
      data: [
        { region: 'EU', country: 'CZ', period: 'Q1', amount: 1 },
        { region: 'EU', country: 'DE', period: 'Q2', amount: 2 },
        { region: 'US', country: 'NY', period: 'Q1', amount: 4 },
      ],
      rows: [rowField('region'), rowField('country')],
      columns: [{ field: 'period' }],
      values: [valueField('amount'), valueField('amount', summary.COUNT)],
    })

    const sumOf = (row: any, period: string) => getCell(result, row, cell => {
      return cell.measureId === 'amount-SUM' && cell.columnPath[0] === period
    })

    const czRow = getDataRow(result, ['EU', 'CZ'])
    const euHeader = getDataRow(result, ['EU'])
    const euSubtotal = getRowByKind(result, 'subtotal', ['EU'])
    const grandTotal = getRowByKind(result, 'grandTotal')

    expect(sumOf(czRow, 'Q1')).toMatchObject({ aggregated: 1, hasValue: true })
    expect(sumOf(czRow, 'Q2')).toMatchObject({ aggregated: 0, hasValue: false })
    expect(sumOf(euHeader, 'Q2')?.aggregated).toBe(2)
    expect(sumOf(euSubtotal, '__grand_total__')?.aggregated).toBe(3)
    expect(sumOf(grandTotal, 'Q1')?.aggregated).toBe(5)
    expect(sumOf(grandTotal, '__grand_total__')?.aggregated).toBe(7)
    expect(getCell(result, grandTotal, cell => {
      return cell.measureId === 'amount-COUNT' && cell.columnPath[0] === '__grand_total__'
    })?.aggregated).toBe(3)
  })

  it('keeps paths distinct when keys contain path separators', () => {
    const result = transform({
      data: [
        { level1: 'a/b', level2: 'c', amount: 1 },
        { level1: 'a', level2: 'b/c', amount: 10 },
        { level1: 'a:b', level2: 'c', amount: 100 },
      ],
      rows: [rowField('level1'), rowField('level2')],
      values: [valueField('amount')],
    })

    expect(getCell(result, getDataRow(result, ['a/b', 'c']), () => true)?.aggregated).toBe(1)
    expect(getCell(result, getDataRow(result, ['a', 'b/c']), () => true)?.aggregated).toBe(10)
    expect(getCell(result, getDataRow(result, ['a:b', 'c']), () => true)?.aggregated).toBe(100)
    // Each row path keeps its own row id
    const leafIds = result.data
      .filter(item => item.rowItem.kind === 'data' && item.groupPath.length === 2)
      .map(item => item.id)

    expect(new Set(leafIds).size).toBe(3)
  })
})
