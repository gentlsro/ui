import type { IDatePickerUi } from '../date-picker.theme'

export type IDatePickerNavigationProps = {
  modelValue: Datetime
  utc?: boolean
  ui?: IDatePickerUi
}
