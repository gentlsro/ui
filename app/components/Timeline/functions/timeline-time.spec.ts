import { expect, it } from 'vitest'
import { timelineTime } from './timeline-time'

it('uses the event’s calendar day in the selected zone for absolute and relative labels', () => {
  const prague = { locale: 'en', timeZone: 'Europe/Prague' }
  const time = '2026-10-31T23:30:00Z'

  expect(timelineTime(time, prague)).toBe('November 1, 2026 at 12:30 AM')
  expect(timelineTime('2026-11-01T01:30:00+02:00', { ...prague, relativeTo: '2026-11-01' })).toBe('Today, 12:30 AM')
  expect(timelineTime(time, { locale: 'en', relativeTo: '2026-11-01' })).toBe('Yesterday, 11:30 PM')
  expect(timelineTime('2026-10-31', { locale: 'en', relativeTo: '2026-11-01' })).toBe('Yesterday')
})

it('stays relative within a week of the reference day, then shows the date', () => {
  const options = { locale: 'en', relativeTo: '2026-11-10' }

  expect(timelineTime('2026-11-13', options)).toBe('In 3 days')
  expect(timelineTime('2026-11-04', options)).toBe('6 days ago')
  expect(timelineTime('2026-11-03', options)).toBe('November 3, 2026')
  expect(timelineTime('2027-01-09', options)).toBe('January 9, 2027')
  expect(timelineTime('2026-11-09', { ...options, locale: 'cs' })).toBe('Včera')
})

it('preserves plain calendar dates and wall times even during a spring-forward gap', () => {
  const options = { locale: 'en', timeZone: 'Europe/Prague' }

  expect(timelineTime('2026-11-01', { ...options, locale: 'cs' })).toBe('1. listopadu 2026')
  expect(timelineTime('2026-03-29T02:30', options)).toBe('March 29, 2026 at 2:30 AM')
})

it('returns text that is not a date unchanged', () => {
  expect(timelineTime('Q3 2026', { locale: 'en' })).toBe('Q3 2026')
})

it('reads a timestamp reference in the zone and ignores one that is not a date', () => {
  const time = '2026-11-01T10:00:00Z'

  expect(timelineTime(time, { locale: 'en', relativeTo: '2026-11-01T23:30:00Z' })).toBe('Today, 10:00 AM')
  expect(timelineTime(time, { locale: 'en', timeZone: 'Europe/Prague', relativeTo: '2026-11-01T23:30:00Z' }))
    .toBe('Yesterday, 11:00 AM')
  expect(timelineTime(time, { locale: 'en', relativeTo: 'soon' })).toBe('November 1, 2026 at 10:00 AM')
  expect(timelineTime(time, { locale: 'en', relativeTo: '2026-13-45' })).toBe('November 1, 2026 at 10:00 AM')
})
