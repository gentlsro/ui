import { ComparatorEnum } from '$comparatorEnum'
import type { TableColumn } from '../models/table-column.model'
import { currencySymbol } from '../../Inputs/CurrencyInput/currency-symbol'
import { getAvailableComparators } from './get-available-comparators'
import { tableIsNumericColumn } from './table-is-numeric-column'

export const lowerBound = ComparatorEnum.GREATER_THAN_OR_EQUAL
export const upperBound = ComparatorEnum.LESS_THAN_OR_EQUAL

export function quickUpperBound(column: TableColumn) {
  const type = column.dataType.replace(/Simple$/, '')

  // A calendar day includes every instant up to (but excluding) the following midnight.
  return ['datetime', 'timestamp', 'fullDateTime', 'yearMonth'].includes(type)
    ? ComparatorEnum.LESS_THAN
    : upperBound
}

export function quickNumber(value: unknown) {
  if (typeof value === 'string' && value.trim()) {
    value = Number(value)
  }

  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

export function quickDate(value: Datetime, exclusive = false) {
  const date = toPlainDate(value)

  return exclusive ? date?.subtract({ days: 1 }) : date
}

/** Convert inclusive calendar selections to the column's stored filter bounds. */
export function quickPeriod(column: TableColumn, start?: string, end?: string) {
  const type = column.dataType.replace(/Simple$/, '')
  const upper = quickUpperBound(column)
  if (type === 'time') {
    return { start, end, upper }
  }

  const first = toPlainDate(start)
  const last = toPlainDate(end)
  if (type === 'yearMonth') {
    return {
      start: first?.with({ day: 1 }).toString(),
      end: last?.with({ day: 1 }).add({ months: 1 }).toString(),
      upper,
    }
  }

  return {
    start: first?.toString(),
    end: (upper === ComparatorEnum.LESS_THAN ? last?.add({ days: 1 }) : last)?.toString(),
    upper,
  }
}

/** Only use a shortcut when it can represent every editable condition without loss. */
export function quickEditor(column: TableColumn) {
  const filters = column.filterDbQuery.filter(item => !item.nonInteractive)
  const type = column.dataType.replace(/Simple$/, '')
  const available = getAvailableComparators(column.dataType, {
    includeSelectorComparators: !!column.getDistinctData,
    extraComparators: column.extraComparators,
    allowedComparators: column.comparators,
  })
  const allows = (op: ComparatorEnum) => available.includes(op)
  const single = (op: ComparatorEnum) => allows(op) && filters.length <= 1
    && filters.every(item => item.comparator === op)

  if (column.filterComponent) {
    return 'conditions'
  }

  if (column.getDistinctData) {
    return single(ComparatorEnum.IN) && filters.every(item => Array.isArray(item.value)) ? 'choices' : 'conditions'
  }

  if (isBooleanDataType(type) && single(ComparatorEnum.IS)) {
    return 'boolean'
  }

  if (type === 'string' && single(ComparatorEnum.CONTAINS)) {
    return 'text'
  }

  const upper = quickUpperBound(column)
  if (!allows(lowerBound) || !allows(upper)
    || filters.some(item => item.comparator !== lowerBound && item.comparator !== upper)
    || new Set(filters.map(item => item.comparator)).size !== filters.length) {
    return 'conditions'
  }

  if (type === 'time') {
    return 'time'
  }

  if (getDateTypes().includes(column.dataType)) {
    const canEdit = filters.every(item => {
      const date = toZonedDateTime(item.value, { utc: type === 'timestamp' })

      return date && date.equals(date.startOfDay()) && (type !== 'yearMonth' || date.day === 1)
    })

    return canEdit ? 'date' : 'conditions'
  }

  if ((type === 'duration' || tableIsNumericColumn({ dataType: column.dataType }))
    && filters.every(item => !isNil(quickNumber(item.value)))) {
    return 'range'
  }

  return 'conditions'
}

export type QuickEditor = ReturnType<typeof quickEditor>

/** Update both bounds atomically, retaining fixed filters and existing filter ids. */
export function setQuickFilters(column: TableColumn, entries: [ComparatorEnum, unknown][]) {
  const next = column.filters.filter(item => item.nonInteractive)
  for (const [comparator, value] of entries) {
    if (!isNil(value) && value !== '') {
      const existing = column.filters.find(item => !item.nonInteractive && item.comparator === comparator)
      next.push(new FilterItem({ ...(existing ?? column), comparator, value, filteredKeys: {} }))
    }
  }

  column.filters = next
}

export function quickNumberOptions(column: TableColumn, locale?: { code: string, currency?: unknown }) {
  const type = column.dataType.replace(/Simple$/, '')
  const props = typeof column.filterComponentProps === 'function'
    ? column.filterComponentProps({ field: column.field, comparator: lowerBound }, column)
    : column.filterComponentProps
  const defaults = getComponentProps('currencyInput')
  const currency = type === 'currency' ? currencySymbol({ ...defaults, ...props }, locale) : undefined
  const unit = type === 'percent' ? '%' : currency ?? ''
  const digits = props?.fractionDigits ?? (type === 'currency' ? defaults.fractionDigits : 12)

  return { unit, digits, prepend: type === 'currency' && (props?.currencyPosition ?? defaults.currencyPosition) === 'prepend' }
}

export function quickNumberLabel(column: TableColumn, value: number, locale: string, options = quickNumberOptions(column)) {
  const type = column.dataType.replace(/Simple$/, '')
  if (column.filterLabelFormat || type === 'duration') {
    return formatValue(value, undefined, {
      dataType: column.dataType,
      format: column.filterLabelFormat,
      localeIso: locale,
    })
  }

  const { unit, digits, prepend } = options
  const text = value.toLocaleString(locale, {
    minimumFractionDigits: type === 'currency' ? digits : 0,
    maximumFractionDigits: digits,
  })

  return unit ? prepend ? `${unit}${text}` : `${text} ${unit}` : text
}
