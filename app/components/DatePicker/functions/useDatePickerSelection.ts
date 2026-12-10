import type { Ref } from 'vue'
import type { IDatePickerProps } from '../types/datepicker-props.type'
import type { Day } from '#layers/utilities/app/models/day.model'
import type { DayEnum } from '#layers/utilities/app/enums/day.enum'

// Functions
import { getCalendarDateString, getShownDateString, getShownTimeZone } from './datepicker-calendar-date'

/**
 * Committed values, disabled-day rules, and single/multiple selection.
 * `timeZone` is the zone a local picker shows stored instants in, see
 * `useDisplayTimeZone`.
 */
export function useDatePickerSelection(
  props: IDatePickerProps,
  originalModel: Ref<any>,
  timeZone: Readonly<Ref<string | undefined>>,
) {
  const { getCalendarDateValue } = useDateUtils()

  // The committed values as stored: `model` turns them into `Temporal.PlainDate`,
  // which no longer tells whether a value was a serialized instant
  function getStoredValues(): Datetime[] {
    const value = originalModel.value

    if (Array.isArray(value)) {
      return value
    }

    return isNil(value) || value === '' ? [] : [value]
  }

  // A local picker hydrating server HTML from another zone reads a stored
  // instant in the server's zone, so it marks the same day as the server
  function getValueTimeZone(value: Datetime) {
    return getShownTimeZone(value, { utc: props.utc, timeZone: timeZone.value })
  }

  function isOnDay(value: Datetime, day: Day) {
    const shownTimeZone = getValueTimeZone(value)

    return shownTimeZone
      ? getCalendarDateString(value, shownTimeZone) === day.dateString
      : toPlainDate(value, { utc: props.utc })?.equals(day.dateObj) ?? false
  }

  function isDayDisabled(day: Day) {
    if (!props.disabledDays && !props.allowedDays) {
      return false
    }

    const disabled = typeof props.disabledDays === 'function'
      ? props.disabledDays(day.dateObj)
      : props.disabledDays?.some(d => isOnDay(d, day))

    if (disabled) {
      return true
    }

    if (typeof props.allowedDays === 'function') {
      return !props.allowedDays(day.dateObj)
    } else if (props.allowedDays) {
      return !props.allowedDays.some(d => isOnDay(d, day))
    }

    return false
  }

  // Data
  const model = computed<Temporal.PlainDate | Temporal.PlainDate[] | null>({
    get() {
      if (props.multi) {
        if (Array.isArray(originalModel.value)) {
          return originalModel.value
            .map(m => toPlainDate(m, { utc: props.utc }))
            .filter((d): d is Temporal.PlainDate => !!d)
        }

        const single = toPlainDate(originalModel.value, { utc: props.utc })

        return single ? [single] : []
      }

      if (isNil(originalModel.value) || originalModel.value === '') {
        return null
      }

      return toPlainDate(originalModel.value, { utc: props.utc }) ?? null
    },
    set(val) {
      originalModel.value = val
    },
  })

  /** The selected calendar dates (`YYYY-MM-DD`), each read in the zone the picker shows it in */
  const selectedDates = computed(() => {
    const dates = getStoredValues()
      .map(value => getShownDateString(value, { utc: props.utc, timeZone: timeZone.value }))
      .filter(Boolean)

    return props.multi ? dates : dates.slice(-1)
  })

  /** Whether a calendar date (`YYYY-MM-DD`) can't be picked, by `disabledDays` and `allowedDays` */
  function isDateDisabled(date: string) {
    return !!isDayDisabled({ dateString: date, dateObj: Temporal.PlainDate.from(date) } as Day)
  }

  /** Commits calendar dates (`YYYY-MM-DD`): every one in a multi picker, else the first */
  function setSelectedDates(dates: string[]) {
    const plainDates = dates.map(date => Temporal.PlainDate.from(date))

    model.value = props.multi ? plainDates : (plainDates[0] ?? null)
  }

  /**
   * The last committed calendar date, the one the view opens on, or `undefined`
   * without one. A stored instant is read in the zone it is shown in.
   */
  function getLastValue(): Temporal.PlainDate | undefined {
    const value = getStoredValues().at(-1)

    if (isNil(value)) {
      return undefined
    }

    const shownTimeZone = getValueTimeZone(value)

    return shownTimeZone
      ? toPlainDate(value, { timeZone: shownTimeZone })
      : toPlainDate(value, { utc: props.utc })
  }

  function selectToday() {
    const todayDate = getCalendarDateValue(undefined, { utc: props.utc })
    const isExcluded = !!props.excludedDays?.includes((todayDate.dayOfWeek % 7) as DayEnum)

    if (isExcluded || isDateDisabled(todayDate.toString())) {
      return
    }

    if (props.multi) {
      const existing = Array.isArray(model.value) ? model.value : model.value ? [model.value] : []

      if (existing.some(date => date.equals(todayDate))) {
        return
      }

      model.value = [...existing, todayDate]

      return
    }

    model.value = todayDate
  }

  return { getLastValue, selectedDates, isDateDisabled, setSelectedDates, selectToday }
}
