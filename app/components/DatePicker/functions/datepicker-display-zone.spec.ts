import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import type { IDatePickerProps } from '../types/datepicker-props.type'
import type * as CalendarDateModule from './datepicker-calendar-date'
import type * as SelectionModule from './useDatePickerSelection'
import type * as ViewModule from './useDatePickerView'
import { Day } from '#layers/utilities/app/models/day.model'

/**
 * A Prague server renders a picker at 02:30 on 1 December, while the New York
 * browser hydrating it is still on 30 November. The picker read today, the
 * month it opens on and a stored instant in the zone the code ran in, so the
 * browser's first render differed from the server HTML. While hydrating, it
 * reads them in the server's zone (the display zone) and in its own once
 * mounted (`timeZone` cleared).
 */
const ORIGINAL_TZ = process.env.TZ
process.env.TZ = 'America/New_York'

const SERVER_ZONE = 'Europe/Prague'
const NOW = '2026-12-01T01:30:00.000Z'

// 2026-06-16 01:30 in Prague, 2026-06-15 19:30 in New York
const INSTANT = '2026-06-15T23:30:00.000Z'

let calendarDate: typeof CalendarDateModule
let selection: typeof SelectionModule
let view: typeof ViewModule

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(NOW) })
  calendarDate = await import('./datepicker-calendar-date')
  selection = await import('./useDatePickerSelection')
  view = await import('./useDatePickerView')
})

afterAll(() => {
  vi.useRealTimers()
  process.env.TZ = ORIGINAL_TZ
})

function createDay(date: string, utc = false) {
  const value = toPlainDate(date, { utc })!

  return new Day(value, { periodStart: startOf(value, 'month'), periodEnd: endOf(value, 'month') }, { useUtc: utc })
}

describe('today in the display zone', () => {
  it('runs in a zone that is still on the previous day', () => {
    expect(calendarDate.getCalendarDateString()).toBe('2026-11-30')
    expect(calendarDate.getCalendarDateString(undefined, SERVER_ZONE)).toBe('2026-12-01')
  })

  it('opens an empty local picker on the month of today in the display zone', () => {
    expect(view.getTodayValue({ timeZone: SERVER_ZONE }).toString()).toBe('2026-12-01')
    expect(view.getTodayValue({}).toString()).toBe('2026-11-30')
  })

  it('moves an empty local picker to the browser\'s month once mounted', async () => {
    const timeZone = ref<string | undefined>(SERVER_ZONE)
    const { navigationDate } = view.useDatePickerView({ utc: false }, { getLastValue: () => undefined, timeZone })

    expect(navigationDate.value.toPlainYearMonth().toString()).toBe('2026-12')

    timeZone.value = undefined
    await nextTick()

    expect(navigationDate.value.toPlainYearMonth().toString()).toBe('2026-11')
  })

  it('opens an empty utc picker on the UTC month in every zone', async () => {
    const timeZone = ref<string | undefined>(SERVER_ZONE)
    const { navigationDate } = view.useDatePickerView({ utc: true }, { getLastValue: () => undefined, timeZone })

    expect(navigationDate.value.toPlainYearMonth().toString()).toBe('2026-12')

    timeZone.value = undefined
    await nextTick()

    expect(navigationDate.value.toPlainYearMonth().toString()).toBe('2026-12')
  })

  it('moves a picker with a stored instant to the browser\'s month once mounted', async () => {
    const timeZone = ref<string | undefined>(SERVER_ZONE)
    // 1 June 00:30 in Prague, still 31 May in New York
    const instant = '2026-05-31T22:30:00.000Z'
    const getLastValue = () => toPlainDate(calendarDate.getCalendarDateString(instant, timeZone.value))
    const { navigationDate } = view.useDatePickerView({ utc: false }, { getLastValue, timeZone })

    expect(navigationDate.value.toPlainYearMonth().toString()).toBe('2026-06')

    timeZone.value = undefined
    await nextTick()

    expect(navigationDate.value.toPlainYearMonth().toString()).toBe('2026-05')
  })
})

describe('a stored instant in the display zone', () => {
  // The selection reads the locale and the UI store of a Nuxt app
  async function setup(model: unknown, props: Partial<IDatePickerProps> = {}) {
    const timeZone = ref<string | undefined>(SERVER_ZONE)
    let result!: ReturnType<typeof selection.useDatePickerSelection>
    await mountSuspended(defineComponent({
      setup() {
        result = selection.useDatePickerSelection({ utc: false, ...props } as IDatePickerProps, ref(model), timeZone)

        return () => h('div')
      },
    }))

    return { timeZone, ...result }
  }

  it('selects the server\'s day while hydrating and the browser\'s day once mounted', async () => {
    const { timeZone, isSelected, getLastValue } = await setup(INSTANT)

    expect(isSelected(createDay('2026-06-16'))).toBe(true)
    expect(isSelected(createDay('2026-06-15'))).toBe(false)
    expect(getLastValue()!.toString()).toBe('2026-06-16')

    timeZone.value = undefined

    expect(isSelected(createDay('2026-06-15'))).toBe(true)
    expect(isSelected(createDay('2026-06-16'))).toBe(false)
    expect(getLastValue()!.toString()).toBe('2026-06-15')
  })

  it('reads every value of a multi model the same way', async () => {
    const { isSelected } = await setup([INSTANT, '2026-06-20'])

    expect(isSelected(createDay('2026-06-16'))).toBe(true)
    expect(isSelected(createDay('2026-06-20'))).toBe(true)
    expect(isSelected(createDay('2026-06-15'))).toBe(false)
  })

  it('does not move a value without a zone or a utc value', async () => {
    expect((await setup('2026-06-15')).isSelected(createDay('2026-06-15'))).toBe(true)
    expect((await setup(Temporal.PlainDate.from('2026-06-15'))).isSelected(createDay('2026-06-15'))).toBe(true)
    expect((await setup(INSTANT, { utc: true })).isSelected(createDay('2026-06-15', true))).toBe(true)
    expect((await setup(INSTANT, { utc: true })).getLastValue()!.toString()).toBe('2026-06-15')
  })

  it('opens on nothing without a committed value', async () => {
    expect((await setup(null)).getLastValue()).toBeUndefined()
    expect((await setup('')).getLastValue()).toBeUndefined()
    expect((await setup([])).getLastValue()).toBeUndefined()
  })
})

describe('day rules given as instants in the display zone', () => {
  async function setup(props: Partial<IDatePickerProps>) {
    const timeZone = ref<string | undefined>(SERVER_ZONE)
    let result!: ReturnType<typeof selection.useDatePickerSelection>
    await mountSuspended(defineComponent({
      setup() {
        result = selection.useDatePickerSelection({ utc: false, ...props } as IDatePickerProps, ref(null), timeZone)

        return () => h('div')
      },
    }))

    return { timeZone, ...result }
  }

  // An app may pass the instant strings it received from its API
  const instants = [INSTANT]

  it('disables the server\'s day while hydrating and the browser\'s day once mounted', async () => {
    const { timeZone, isDayDisabled } = await setup({ disabledDays: instants })

    expect(isDayDisabled(createDay('2026-06-16'))).toBe(true)
    expect(isDayDisabled(createDay('2026-06-15'))).toBe(false)

    timeZone.value = undefined

    expect(isDayDisabled(createDay('2026-06-15'))).toBe(true)
    expect(isDayDisabled(createDay('2026-06-16'))).toBe(false)
  })

  it('allows the server\'s day while hydrating and the browser\'s day once mounted', async () => {
    const { timeZone, isDayDisabled } = await setup({ allowedDays: instants })

    expect(isDayDisabled(createDay('2026-06-16'))).toBe(false)
    expect(isDayDisabled(createDay('2026-06-15'))).toBe(true)

    timeZone.value = undefined

    expect(isDayDisabled(createDay('2026-06-15'))).toBe(false)
    expect(isDayDisabled(createDay('2026-06-16'))).toBe(true)
  })

  it('reads `Temporal` rules and a utc picker\'s rules as before', async () => {
    const { isDayDisabled } = await setup({ disabledDays: [toZonedDateTime(INSTANT)!] })

    // The browser's object is the 15th in New York, in either zone
    expect(isDayDisabled(createDay('2026-06-15'))).toBe(true)
    expect(isDayDisabled(createDay('2026-06-16'))).toBe(false)

    const utc = await setup({ utc: true, disabledDays: instants })

    expect(utc.isDayDisabled(createDay('2026-06-15', true))).toBe(true)
    expect(utc.isDayDisabled(createDay('2026-06-16', true))).toBe(false)
  })
})

describe('an event date in the display zone', () => {
  it('keys an instant on the server\'s day while hydrating and the browser\'s once mounted', () => {
    expect(calendarDate.getShownDateString(INSTANT, { timeZone: SERVER_ZONE })).toBe('2026-06-16')
    expect(calendarDate.getShownDateString(Date.parse(INSTANT), { timeZone: SERVER_ZONE })).toBe('2026-06-16')
    expect(calendarDate.getShownDateString(INSTANT, {})).toBe('2026-06-15')
  })

  it('does not move a value without a zone, an object or a utc value', () => {
    expect(calendarDate.getShownDateString('2026-06-15T23:30', { timeZone: SERVER_ZONE })).toBe('2026-06-15')
    expect(calendarDate.getShownDateString(toZonedDateTime(INSTANT)!, { timeZone: SERVER_ZONE })).toBe('2026-06-15')
    expect(calendarDate.getShownDateString(INSTANT, { utc: true, timeZone: SERVER_ZONE })).toBe('2026-06-15')
    // 2026-06-16 02:00 in New York, 2026-06-16 06:00 in UTC
    expect(calendarDate.getShownDateString('2026-06-16T06:00:00.000Z', { utc: true })).toBe('2026-06-16')
  })
})
