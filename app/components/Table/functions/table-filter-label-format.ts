// Types
import type { IFormatValueOptions } from '#layers/utilities/app/types/format-value-options.type'
import type { TableColumn } from '../models/table-column.model'

type IFormat = NonNullable<IFormatValueOptions['format']>

/**
 * The format of a filter's value in its labels: the filter's or column's own label format, else the column's `format`.
 * That one is written for cells and a filter has no row, so one that needs the row and throws shows the value by its
 * data type instead of breaking the table.
 */
export function tableFilterLabelFormat(
  column?: Pick<TableColumn, 'format' | 'filterLabelFormat'>,
  filterFormat?: IFormat,
): IFormat | undefined {
  const labelFormat = column?.filterLabelFormat ?? filterFormat

  if (labelFormat || !column?.format) {
    return labelFormat
  }

  const format: IFormat = column.format

  return (row, value, options) => {
    try {
      return format(row, value, options)
    } catch {
      return formatValue(value, undefined, { ...options, format: undefined })
    }
  }
}
