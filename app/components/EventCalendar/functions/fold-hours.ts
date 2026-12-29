import type { Span } from '@ui-sdk/core'

/** An hour whose events stand as one block */
export type EventCalendarFold<S extends Span> = {
  track: string

  /** Its first minute */
  start: number

  /** Every event in progress in it */
  spans: S[]
}

/** What is left of an event outside the folded hours knows the event's own times */
export type EventCalendarCut<S extends Span> = S & { whole?: S }

/** How many of the spans run at once at most, from a minute on */
function peakFrom(spans: Span[], from: number) {
  return Math.max(...spans.map(({ start }) => {
    const minute = Math.max(start, from)

    return spans.filter(span => span.start <= minute && minute < span.end).length
  }))
}

/**
 * Folds the hours with more events at once than `limit`: they leave the calendar for one block each, and an event that
 * also runs outside them keeps those parts
 */
export function foldHours<S extends Span>(spans: S[], limit: number): { spans: EventCalendarCut<S>[], folds: EventCalendarFold<S>[] } {
  const byHour = new Map<string, EventCalendarFold<S>>()

  for (const span of spans) {
    for (let start = Math.floor(span.start / 60) * 60; start < span.end; start += 60) {
      const key = `${span.track}:${start}`
      const fold = byHour.get(key) ?? { track: span.track, start, spans: [] }

      fold.spans.push(span)
      byHour.set(key, fold)
    }
  }

  const folds = [...byHour.values()].filter(fold => fold.spans.length > limit && peakFrom(fold.spans, fold.start) > limit)
  const folded = new Set(folds.map(fold => `${fold.track}:${fold.start}`))

  const shown = spans.flatMap(span => {
    const parts: EventCalendarCut<S>[] = []
    let isOpen = false

    for (let start = Math.floor(span.start / 60) * 60; start < span.end; start += 60) {
      if (folded.has(`${span.track}:${start}`)) {
        isOpen = false
        continue
      }

      const end = Math.min(start + 60, span.end)

      if (isOpen) {
        parts.at(-1)!.end = end
      } else {
        parts.push({ ...span, id: parts.length ? `${span.id}:${parts.length + 1}` : span.id, start: Math.max(start, span.start), end, whole: span })
        isOpen = true
      }
    }

    return parts.length === 1 && parts[0]!.start === span.start && parts[0]!.end === span.end ? [span] : parts
  })

  return { spans: shown, folds }
}
