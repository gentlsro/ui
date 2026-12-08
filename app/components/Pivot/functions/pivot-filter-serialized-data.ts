import type { ExtendedDataType } from '$dataType'
import { filterData } from '#layers/utilities/app/functions/filter-data'
import { normalizeText } from '#layers/utilities/shared/utils/normalize-text'
import type { IPivotTransformWorkerFilter } from './pivot-transform-worker-payload'

export function applyPivotSerializedFilters<T extends IItem>(
  data: T[],
  filters: IPivotTransformWorkerFilter<T>[],
  options?: {
    transliterate?: boolean
    /** The app's `useUtc`, passed as `useFiltering` passes it: `$date` reads a present but undefined `utc` as UTC */
    useUtc?: boolean
    /** Date data types, app-extended ones included; the worker cannot read them from the Utilities config */
    dateTypes?: ExtendedDataType[]
    /** Number data types, app-extended ones included, which compare by value as on the main thread */
    numberTypes?: ExtendedDataType[]
    /** Zone date filters read instants in, the same zone date groups start their days in */
    timeZone?: string
  },
): T[] {
  if (!filters.length) {
    return data
  }

  return filterData({
    data,
    filters: filters.map(filter => ({
      field: filter.field,
      dataType: filter.dataType,
      comparator: filter.comparator,
      value: filter.filterValue,
    })),
    normalizeText,
    transliterate: options?.transliterate,
    useUtc: options?.useUtc,
    dateTypes: options?.dateTypes,
    numberTypes: options?.numberTypes,
    timeZone: options?.timeZone,
  })
}
