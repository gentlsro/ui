import type { YearMonthValueFormat } from '../types/year-month-selector-props.type'

type YearMonthDateValue = {
  format: (format: string) => string
  startOf: (unit: 'month') => { valueOf: () => number }
}

export function getYearMonthModelValue(options: {
  date: YearMonthDateValue
  valueFormat: YearMonthValueFormat
}) {
  const { date, valueFormat } = options

  // A year change keeps the day and time, a month pick does not: snap both
  // to the same canonical start of the month
  return valueFormat === 'year-month'
    ? date.format('YYYY-MM')
    : date.startOf('month').valueOf()
}
