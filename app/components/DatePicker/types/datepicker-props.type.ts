// Types
import type { DayEvent } from './DayEvent.type'
import type { IDatePickerUi } from '../date-picker.theme'

// Models
import type { DayEnum } from '#layers/utilities/app/enums/day.enum'

export type IDatePickerProps = {
  /**
   * Days that are allowed to be selected. An instant (a timestamp or a date
   * string with a zone) is read in the zone the picker shows it in
   */
  allowedDays?: Array<NonNullable<Datetime>> | ((date: Temporal.PlainDate) => boolean)

  /**
   * Days that are disabled. An instant (a timestamp or a date string with a
   * zone) is read in the zone the picker shows it in
   */
  disabledDays?: Array<NonNullable<Datetime>> | ((date: Temporal.PlainDate) => boolean)

  /**
   * Events for given days
   */
  events?: DayEvent[]

  /**
   * Days that are excluded
   *
   * Use-case: No weekends
   */
  excludedDays?: DayEnum[]

  /**
   * Model value
   */
  modelValue?: Datetime | Datetime[]

  /**
   * Whether to allow multiple selection
   */
  multi?: boolean

  /**
   * When true, the date picker will not show `Today` button
   */
  noControls?: boolean

  /**
   * Whether to show shortcuts
   */
  shortcuts?: boolean

  /**
   * Whether to use UTC time
   */
  utc?: boolean

  /**
   * Classes for the picker's parts, merged over `datePickerTheme` (a class that conflicts with a default replaces it)
   */
  ui?: IDatePickerUi
}
