// Types
import type { IFormatValueOptions } from '#layers/utilities/app/types/format-value-options.type'
import type { TableColumn } from '../models/table-column.model'

type IFormat = NonNullable<IFormatValueOptions['format']>

/**
 * The format of a filter's value in its labels: the column's `filterLabelFormat`, else the filter's or column's
 * `format`. That one is written for cells and a filter has no row, so one that needs the row (it throws or returns
 * nothing) shows the value by its data type.
 */
export function tableFilterLabelFormat(
  column?: Pick<TableColumn, 'format' | 'filterLabelFormat'>,
  filterFormat?: IFormat,
): IFormat | undefined {
  // Filters made from a column carry its `format`
  const format: IFormat | undefined = filterFormat ?? column?.format

  if (column?.filterLabelFormat || !format) {
    return column?.filterLabelFormat
  }

  return (row, value, options) => {
    try {
      const label = format(row, value, options)

      if (!isNil(label)) {
        return label
      }
    } catch {
      // Shown by its data type, below
    }

    return formatValue(value, undefined, { ...options, format: undefined })
  }
}
