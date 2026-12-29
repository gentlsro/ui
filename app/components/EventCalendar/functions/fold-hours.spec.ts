import { describe, expect, it } from 'vitest'

import { foldHours } from './fold-hours'

const at = (hour: number, minute = 0) => hour * 60 + minute
const span = (id: string, start: number, end: number, track = 'mon') => ({ id, track, start, end })

describe('foldHours', () => {
  it('leaves the hours whose events fit side by side', () => {
    const spans = [span('a', at(9), at(10)), span('b', at(9), at(10))]

    expect(foldHours(spans, 2)).toEqual({ spans, folds: [] })
  })

  it('folds an hour with more events at once than fit, on its own track only', () => {
    const crowd = [span('a', at(9), at(10)), span('b', at(9), at(10)), span('c', at(9, 30), at(10))]
    const other = span('d', at(9), at(10), 'tue')
    const result = foldHours([...crowd, other], 2)

    expect(result.spans).toEqual([other])
    expect(result.folds).toEqual([{ track: 'mon', start: at(9), spans: crowd }])
  })

  it('counts events at once, not in a row', () => {
    const spans = [0, 15, 30, 45].map(minute => span(String(minute), at(9, minute), at(9, minute + 15)))

    expect(foldHours(spans, 1)).toEqual({ spans, folds: [] })
  })

  it('counts an event in every hour it touches and shows the rest of it', () => {
    const long = span('long', at(8, 30), at(10))
    const result = foldHours([long, span('b', at(9), at(10))], 1)

    expect(result.folds.map(fold => fold.start)).toEqual([at(9)])
    expect(result.folds[0]!.spans.map(item => item.id)).toEqual(['long', 'b'])
    expect(result.spans).toEqual([{ ...long, end: at(9), whole: long }])
  })

  it('shows an event on both sides of a folded hour, each part with its own id', () => {
    const long = span('long', at(8), at(11))
    const result = foldHours([long, span('b', at(9), at(10))], 1)

    expect(result.spans).toEqual([
      { ...long, end: at(9), whole: long },
      { ...long, id: 'long:2', start: at(10), whole: long },
    ])
  })
})
