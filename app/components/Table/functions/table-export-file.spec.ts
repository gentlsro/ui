import { describe, expect, it } from 'vitest'
import { guardFormula, recordsToGrid, toCsv, toXlsx } from './table-export-file'

describe('table export files', () => {
  it('builds the grid from records, keys in first-seen order', () => {
    expect(recordsToGrid([{ a: 1 }, { b: 2, a: 3 }])).toEqual({
      header: ['a', 'b'],
      rows: [[1, undefined], [3, 2]],
    })
  })

  it('guards formula text but keeps numbers written as text', () => {
    expect(guardFormula('=SUM(A1)')).toBe('\'=SUM(A1)')
    expect(guardFormula('@cmd')).toBe('\'@cmd')
    expect(guardFormula('+420 600 000 000')).toBe('\'+420 600 000 000')
    expect(guardFormula('-12.50')).toBe('-12.50')
    expect(guardFormula('-1 234,5')).toBe('-1 234,5')
  })

  it('writes RFC 4180 CSV with a byte order mark', () => {
    const csv = toCsv({
      header: ['name', 'note'],
      rows: [['A, B', 'say "hi"'], [-5, '=1+1'], [null, new Date('2026-01-02T03:04:05Z')]],
    })

    expect(csv).toBe('﻿name,note\r\n"A, B","say ""hi"""\r\n-5,\'=1+1\r\n,2026-01-02T03:04:05.000Z')
  })

  it('writes an XLSX workbook', async () => {
    const blob = await toXlsx({ header: ['a', 'b'], rows: [[1, 'x'], [new Date(), true]] })

    expect(blob.size).toBeGreaterThan(1000)
  })
})
