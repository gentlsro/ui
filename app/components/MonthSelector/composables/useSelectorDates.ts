// Types
import type { MaybeRefOrGetter, Ref } from 'vue'

type IUseSelectorDatesOptions = {
  model: Ref<Datetime>
  utc: MaybeRefOrGetter<boolean | undefined>
}

/**
 * Today and the model's date as a month or year selector shows them.
 *
 * While the browser hydrates server HTML from another zone, both are read in
 * the server's zone, so near a month or year boundary the browser hydrates
 * the server's month and year and moves to its own zone once mounted. Only
 * serialized instants move between zones (see `isSerializedInstant`); `utc`
 * mode reads everything in UTC.
 */
// @vapor-ready
export function useSelectorDates(options: IUseSelectorDatesOptions) {
  const { model, utc } = options

  // The server's zone while hydrating its HTML, then the browser's
  const timeZone = useDisplayTimeZone()

  const now = useNow({ scheduler: callback => useIntervalFn(callback, $duration(15, 'minute').as('ms')) })

  // In `utc` mode today is UTC like the model, so near a month boundary the
  // current month does not depend on the zone of the server or the browser
  const nowValue = computed(() => {
    if (toValue(utc)) {
      return $date(now.value, { utc: true })
    }

    const date = $date(now.value)

    return timeZone.value ? date.tz(timeZone.value) : date
  })

  // A `null` model falls back to today like an `undefined` one, as
  // `$date(null)` is an invalid date
  function toDate(value: Datetime) {
    if (toValue(utc)) {
      return $date(value ?? undefined, { utc: true })
    }

    if (isNil(value)) {
      return nowValue.value
    }

    const date = $date(value)

    return timeZone.value && isSerializedInstant(value) ? date.tz(timeZone.value) : date
  }

  const dateObj = computed(() => toDate(model.value))

  return { timeZone, nowValue, dateObj, toDate }
}
