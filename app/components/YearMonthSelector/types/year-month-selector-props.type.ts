// Types
import type { IFieldProps } from '../../Field/types/field-props.type'
import type { IYearMonthSelectorUi } from '../year-month-selector.theme'

export type YearMonthValueFormat = 'timestamp' | 'year-month'

export type IYearMonthSelectorProps = IFieldProps & {
  clearable?: boolean
  emptyValue?: any
  modelValue?: Datetime
  utc?: boolean
  valueFormat?: YearMonthValueFormat

  /**
   * Classes for the field's parts (`inputWrapperTheme`) and the picker icon (`yearMonthSelectorTheme`)
   */
  ui?: IFieldProps['ui'] & IYearMonthSelectorUi
}
