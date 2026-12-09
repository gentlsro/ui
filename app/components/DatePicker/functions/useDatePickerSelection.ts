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

  function isSelected(day: Day) {
    return getStoredValues().some(value => isOnDay(value, day))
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
          model.value = model.value.filter(val => !val.equals(day.dateObj))

          return
        }

        model.value = [
          ...(Array.isArray(model.value) ? model.value : model.value ? [model.value] : []),
          day.dateObj,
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
          const selectedDate = (model.value as Temporal.PlainDate[])[0]!

          if (selectedDate.equals(day.dateObj)) {
            model.value = []
          } else {
            const [first, last] = Temporal.PlainDate.compare(selectedDate, day.dateObj) <= 0
              ? [selectedDate, day.dateObj]
              : [day.dateObj, selectedDate]
            const dates: Temporal.PlainDate[] = []
            let current = first

            while (Temporal.PlainDate.compare(current, last) <= 0) {
              dates.push(current)
              current = current.add({ days: 1 })
            }

            model.value = dates
          }
        } else {
          model.value = [day.dateObj]
        }
      }

      // Regular click
      else {
        model.value = [day.dateObj]
      }

      return
    }

    model.value = day.dateObj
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

    if (props.multi) {
      model.value = [
        ...(Array.isArray(model.value) ? model.value : model.value ? [model.value] : []),
        todayDate,
      ]

      return
    }

    model.value = todayDate
  }

  return { getLastValue, isSelected, isDayDisabled, handleDaySelect, selectToday }
}
