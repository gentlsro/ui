// Types
import type { MaybeRefOrGetter, Ref } from 'vue'

type IUseSelectorDatesOptions = {
  model: Ref<Datetime>
  utc: MaybeRefOrGetter<boolean | undefined>
}

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000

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

  const currentNow = useNow({ scheduler: callback => useIntervalFn(callback, FIFTEEN_MINUTES_MS) })

  // In `utc` mode today is UTC like the model, so near a month boundary the
  // current month does not depend on the zone of the server or the browser
  const nowValue = computed<Temporal.ZonedDateTime>(() => {
    const zone = toValue(utc) ? 'UTC' : (timeZone.value ?? localTimeZone())

    return Temporal.Instant.fromEpochMilliseconds(currentNow.value.getTime()).toZonedDateTimeISO(zone)
  })

  function toDate(value: Datetime): Temporal.ZonedDateTime {
    if (toValue(utc)) {
      return toZonedDateTime(value, { utc: true }) ?? nowValue.value
    }

    if (isNil(value)) {
      return nowValue.value
    }

    const date = toZonedDateTime(value)

    if (!date) {
      return nowValue.value
    }

    return timeZone.value && isSerializedInstant(value) ? date.withTimeZone(timeZone.value) : date
  }

  const dateObj = computed(() => toDate(model.value))

  return { timeZone, nowValue, dateObj, toDate }
}
