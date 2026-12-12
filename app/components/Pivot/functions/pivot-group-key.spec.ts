import { describe, expect, it } from 'vitest'
import * as transform from './pivot-transform-data-core'

/**
 * Group labels sort by the language of the pivot (e.g. Czech: `Č` after `C`, `ch` after `h`); number and date
 * fields keep sorting by value. Without a locale, the order stays by character code.
 */

const CITIES = ['Zlín', 'Čechy', 'Cheb', 'Hradec', 'Brno']

describe('pivot group key order', () => {
  it('orders pivot rows and columns by the payload locale', () => {
    const result = transform.pivotTransformDataCore({
      data: CITIES.map(city => ({ city, region: city, amount: 1 })),
      rows: [{ field: 'city', dataType: 'string', minWidth: 1, width: '1px', widthResolved: '1px', resizable: true }],
      columns: [{ field: 'region', dataType: 'string' }],
      values: [{ measureId: 'sum', field: 'amount', summaryType: 'SUM', widthResolved: '1px', _label: 'Sum' }],
      locale: 'cs-CZ',
    } as any)
    const czechOrder = ['Brno', 'Čechy', 'Hradec', 'Cheb', 'Zlín']

    expect(result.data.filter(row => row.rowItem.kind === 'data').map(row => row.groupPath[0])).toEqual(czechOrder)
    expect(result.columnTree.map(node => node.key)).toEqual(czechOrder)
  })
})
