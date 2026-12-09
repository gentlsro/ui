import type { YearMonthValueFormat } from '../types/year-month-selector-props.type'

export function getYearMonthModelValue(options: {
  date: Temporal.ZonedDateTime
  valueFormat: YearMonthValueFormat
}) {
  const { date, valueFormat } = options

  // A year change keeps the day and time, a month pick does not: snap both
  // to the same canonical start of the month
  return valueFormat === 'year-month'
    ? date.toPlainDate().toPlainYearMonth().toString()
    : startOf(date, 'month').epochMilliseconds
}
