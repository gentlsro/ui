import type { ExtendedDataType } from '$dataType'
import type { ComparatorEnum } from '$comparatorEnum'

export type ITableFilterItem<T = IItem> = {
  id?: number | string
  field: ObjectKey<T>
  filterField?: ObjectKey<T>
  value?: any
  comparator: ComparatorEnum
  dataType?: ExtendedDataType
}
