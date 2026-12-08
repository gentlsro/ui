import type { Ref } from 'vue'
import type { IDatePickerProps } from '../types/datepicker-props.type'
import type { Day } from '#layers/utilities/app/models/day.model'

// Functions
import { getCalendarDateString, getShownTimeZone } from './datepicker-calendar-date'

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
  const uiStore = useUIStore()
  const { getCalendarDateValue } = useDateUtils()

  // The committed values as stored: `model` turns them into `DateValue` objects,
  // which no longer tell whether a value was a serialized instant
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
      : $date(value, { utc: props.utc }).isSame(day.dateObj, 'd')
  }

  function isSelected(day: Day) {
    return getStoredValues().some(value => isOnDay(value, day))
  }

  function isDayDisabled(day: Day) {
    if (!props.disabledDays && !props.allowedDays) {
      return false
    }

    // The arrays are typed as `DateValue` objects, which stay in the zone the
    // code runs in; an instant string passed at runtime is read like a
    // stored instant. Objects and function rules are the app's to align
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
  const model = computed<Datetime | Datetime[]>({
    get() {
      if (props.multi) {
        if (Array.isArray(originalModel.value)) {
          return originalModel.value.map(m => $date(m, { utc: props.utc }))
        }

        return originalModel.value ? [$date(originalModel.value, { utc: props.utc })] : []
      }

      if (isNil(originalModel.value) || originalModel.value === '') {
        return null
      }

      return $date(originalModel.value, { utc: props.utc })
    },
    set(val) {
      originalModel.value = val
    },
  })

  function handleDaySelect(day: Day, event: MouseEvent | KeyboardEvent) {
    if (isDayDisabled(day)) {
      return
    }

    if (props.multi) {
      // A tap toggles like a Ctrl click (there is no Ctrl on a phone); a key
      // takes its modifiers as they are
      const isTouch = event instanceof MouseEvent && uiStore.lastPointerDownEvent?.pointerType !== 'mouse'
      const isCtrl = event.ctrlKey || event.metaKey || isTouch
      const isShift = event.shiftKey
      const _isSelected = isSelected(day)

      // Ctrl click
      if (isCtrl) {
        if (_isSelected && Array.isArray(model.value)) {
          model.value = model.value.filter(val => !$date(val).isSame(day.dateObj, 'd'))

          return
        }

        model.value = [
          ...(Array.isArray(model.value) ? model.value : model.value ? [model.value] : []),
          $date(day.dateString, { utc: props.utc }),
        ]
      }

      // Shift click
      else if (isShift) {
        event.preventDefault()
        event.stopPropagation()
        // Remove DOM selection
        document.getSelection()?.removeAllRanges()

        const isOneSelected = Array.isArray(model.value) && model.value.length === 1

        if (isOneSelected) {
          const selectedDate = (model.value as any[])[0] as Datetime
          const isSame = $date(selectedDate, { utc: props.utc }).isSame(day.dateObj, 'd')

          if (isSame) {
            model.value = []
          } else {
            const datesSorted = [$date(selectedDate, { utc: props.utc }), day.dateObj].sort((a, b) => a.diff(b, 'd'))
            let firstDate = datesSorted[0]!
            const lastDate = datesSorted[1]!
            const dates = [firstDate] as Datetime[]

            while (firstDate.isBefore(lastDate, 'd')) {
              dates.push(firstDate.add(1, 'd'))

              firstDate = firstDate.add(1, 'd')
            }

            model.value = dates
          }
        } else {
          model.value = [$date(day.dateString, { utc: props.utc })]
        }
      }

      // Regular click
      else {
        model.value = [$date(day.dateString, { utc: props.utc })]
      }

      return
    }

    model.value = $date(day.dateString, { utc: props.utc })
  }

  /**
   * The last committed value, the one the view opens on, or `undefined`
   * without one. A stored instant is read in the zone it is shown in.
   */
  function getLastValue() {
    const value = getStoredValues().at(-1)

    if (isNil(value)) {
      return undefined
    }

    const shownTimeZone = getValueTimeZone(value)

    return shownTimeZone
      ? $date(getCalendarDateString(value, shownTimeZone))
      : $date(value, { utc: props.utc })
  }

  function selectToday() {
    const today = getCalendarDateValue($date(), { utc: props.utc })

    if (props.multi) {
      model.value = [
        ...(Array.isArray(model.value) ? model.value : model.value ? [model.value] : []),
        today,
      ]

      return
    }

    model.value = today
  }

  return { getLastValue, isSelected, isDayDisabled, handleDaySelect, selectToday }
}
