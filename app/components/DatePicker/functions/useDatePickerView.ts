import type { Ref } from 'vue'
import type { IDatePickerProps } from '../types/datepicker-props.type'

// Functions
import { getCalendarDateString } from './datepicker-calendar-date'

/**
 * The value a picker without a committed value opens on: today read in
 * `timeZone` (see `useDisplayTimeZone`), as a local calendar date. A `utc`
 * picker opens on today's UTC month, the same one in every zone.
 */
export function getTodayValue(options: { utc?: boolean, timeZone?: string }) {
  return options.utc ? $date() : $date(getCalendarDateString(undefined, options.timeZone))
}

/** Browsing state is independent of the committed date selection. */
export function useDatePickerView(
  props: Pick<IDatePickerProps, 'utc'>,
  options: {
    getLastValue: () => Datetime | undefined
    timeZone: Readonly<Ref<string | undefined>>
  },
) {
  const { getLastValue, timeZone } = options

  function getOpeningValue() {
    return getLastValue() ?? getTodayValue({ utc: props.utc, timeZone: timeZone.value })
  }

  const internalValue = ref<Datetime>(getOpeningValue())
  const view = ref<'days' | 'months' | 'years'>('days')
  const navigationDate = computed(() => $date(internalValue.value, { utc: props.utc }).startOf('month'))

  // A picker hydrating server HTML from another zone opens on the server's
  // month and moves to the browser's one once mounted, before the user can
  // browse; the zone does not change after that
  watch(timeZone, () => {
    const value = getOpeningValue()

    if (!$date(value, { utc: props.utc }).isSame(navigationDate.value, 'month')) {
      internalValue.value = value
    }
  })

  const yearsPerPage = 24
  const yearPageStart = ref(Math.floor(navigationDate.value.year() / yearsPerPage) * yearsPerPage)
  const years = computed(() => Array.from({ length: yearsPerPage }, (_, index) => yearPageStart.value + index))
  watch(view, value => {
    if (value === 'years') {
      yearPageStart.value = Math.floor(navigationDate.value.year() / yearsPerPage) * yearsPerPage
    }
  })

  function navigate(direction: number, unit: 'month' | 'year') {
    if (view.value === 'years' && unit === 'year') {
      yearPageStart.value += direction * yearsPerPage
    } else {
      internalValue.value = navigationDate.value.add(direction, unit)
      if (unit === 'month') {
        view.value = 'days'
      }
    }
  }

  function inputYear(year: number) {
    internalValue.value = navigationDate.value.year(year)
    yearPageStart.value = Math.floor(year / yearsPerPage) * yearsPerPage
  }

  function selectMonth(month: number) {
    internalValue.value = navigationDate.value.month(month)
    view.value = 'days'
  }

  function selectYear(year: number) {
    internalValue.value = navigationDate.value.year(year)
    view.value = 'months'
  }

  function sync() {
    internalValue.value = getOpeningValue()
    view.value = 'days'
  }

  return { internalValue, view, navigationDate, years, navigate, inputYear, selectMonth, selectYear, sync }
}
