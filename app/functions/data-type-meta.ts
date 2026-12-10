import type { ExtendedDataType } from '$dataType'

export type IDataTypeCategory = 'text' | 'currency' | 'number' | 'date' | 'boolean' | 'other'

export type IDataTypeMeta = {
  category: IDataTypeCategory
  icon: string
  i18nKey: string
  badgeClass: string
  activeIconClass: string
}

export const DATA_TYPE_CATEGORY_ORDER: readonly IDataTypeCategory[] = [
  'text',
  'currency',
  'number',
  'date',
  'boolean',
  'other',
] as const

export const DATA_TYPE_META: Record<IDataTypeCategory, IDataTypeMeta> = {
  text: {
    category: 'text',
    icon: 'i-mi-text',
    i18nKey: 'pivot.typeText',
    badgeClass: 'bg-surface-muted text-subtle',
    activeIconClass: 'text-ink',
  },
  currency: {
    category: 'currency',
    icon: 'i-grommet-icons:currency',
    i18nKey: 'pivot.typeCurrency',
    badgeClass: 'bg-positive/12 text-positive',
    activeIconClass: 'text-positive',
  },
  number: {
    category: 'number',
    icon: 'i-ant-design:number-outlined',
    i18nKey: 'pivot.typeNumber',
    badgeClass: 'bg-info/12 text-info',
    activeIconClass: 'text-info',
  },
  date: {
    category: 'date',
    icon: 'i-system-uicons:calendar-date',
    i18nKey: 'pivot.typeDate',
    badgeClass: 'bg-warning/12 text-warning',
    activeIconClass: 'text-warning',
  },
  boolean: {
    category: 'boolean',
    icon: 'i-carbon:boolean',
    i18nKey: 'pivot.typeBoolean',
    badgeClass: 'bg-primary/12 text-primary',
    activeIconClass: 'text-primary',
  },
  other: {
    category: 'other',
    icon: 'i-carbon:unknown',
    i18nKey: 'pivot.typeOther',
    badgeClass: 'bg-surface-muted text-subtle',
    activeIconClass: 'text-ink',
  },
}

/**
 * Buckets an `ExtendedDataType` into one of the concise UI icon/badge categories.
 */
export function getDataTypeCategory(dataType?: ExtendedDataType): IDataTypeCategory {
  switch (dataType) {
    case 'string':
    case 'stringSimple':
      return 'text'

    case 'currency':
    case 'currencySimple':
      return 'currency'

    case 'number':
    case 'numberSimple':
    case 'percent':
    case 'percentSimple':
      return 'number'

    case 'date':
    case 'dateSimple':
    case 'datetime':
    case 'datetimeSimple':
    case 'fullDateTime':
    case 'fullDateTimeSimple':
    case 'timestamp':
    case 'timestampSimple':
    case 'yearMonth':
    case 'yearMonthSimple':
    case 'time':
    case 'timeSimple':
    case 'duration':
    case 'durationSimple':
      return 'date'

    case 'boolean':
    case 'booleanSimple':
    case 'bool':
    case 'boolSimple':
      return 'boolean'

    default:
      return 'other'
  }
}

export function getDataTypeMeta(dataType?: ExtendedDataType): IDataTypeMeta {
  return DATA_TYPE_META[getDataTypeCategory(dataType)]
}
