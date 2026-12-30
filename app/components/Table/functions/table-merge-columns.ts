// Functions
import { mergeDeepWith } from '#layers/utilities/shared/utils/merge'

// Types
import type { ITableStateColumn } from '../types/table-state-column.type'

// Models
import { TableColumn } from '../models/table-column.model'

// A component is a value, not configuration. Deep merging would clone its
// definition and drop markRaw, so the reactive column store would hand Vue a
// reactive component. Keep the latest source's component itself.
function keepComponentRaw(_value: unknown, source: unknown, key: string) {
  if (key === 'component' && ((typeof source === 'object' && source !== null) || typeof source === 'function')) {
    return markRaw(toRaw(source))
  }
}

type ITableStateFilters = NonNullable<ITableStateColumn['filters']>

// Filters are replaced as a whole by the source that has them, never mixed by index (see `getColumnFilters`)
function customizeMerge(value: unknown, source: unknown, key: string) {
  return key === 'filters' && Array.isArray(source) ? [...source] : keepComponentRaw(value, source, key)
}

/**
 * The saved filters as they are, also when there are none (the user removed them); else the filters of the column's
 * definition. A saved filter holds only data, so its functions come from the definition's filter it was made of.
 */
function getColumnFilters(defaults: FilterItem<any>[], saved?: ITableStateFilters) {
  if (!saved) {
    return defaults
  }

  const rest = [...defaults]
  const takeDefault = (isMatch: (filter: FilterItem<any>) => boolean) => {
    const index = rest.findIndex(isMatch)

    return index === -1 ? undefined : rest.splice(index, 1)[0]
  }

  const filters = saved.map(filter => {
    const base = takeDefault(item => item.id === filter.id)
      ?? takeDefault(item => item.comparator === filter.comparator)

    return { ...base, ...filter } as FilterItem<any>
  })

  // The user cannot remove a non-interactive filter, so one the saved state does not know is new in the definition
  return [...rest.filter(filter => filter.nonInteractive), ...filters]
}

export function tableMergeColumns(payload: {
  propsColumns?: TableColumn<any>[]
  apiColumns?: Partial<TableColumn<any>>[]
  stateColumns?: ITableStateColumn[]
  useState?: boolean
  isMetaLoading?: boolean
}) {
  const {
    propsColumns = [],
    apiColumns = [],
    stateColumns = [],
    isMetaLoading = false,
    useState = true,
  } = payload

  const colFields = [...new Set([...propsColumns, ...apiColumns, ...stateColumns]
    .map(col => col.field))]

  return colFields.map(colField => {
    const propsCol = (propsColumns.find(col => col.field === colField))
    const apiCol = (apiColumns.find(col => col.field === colField))
    let stateCol = stateColumns.find(col => col.field === colField)

    // Make sure to remove columns that are only in the state but not in any other sources
    // But only if there actually are some api columns
    if (!isMetaLoading && !apiCol && !propsCol) {
      return null
    }

    // In case we don't want to use state, we just extract the `field` and `width`
    // from the state col to keep consistency. We do not include filters, sorting,...
    if (!useState && stateCol) {
      stateCol = pick(stateCol, ['field', 'width']) as ITableStateColumn
    }

    // Merge the column objects, with given priority: state > props > api
    const col = mergeDeepWith({}, [apiCol, propsCol, stateCol], customizeMerge) as TableColumn<any>
    // A saved sort decides the position too, also when the user cleared it
    if (stateCol && 'sort' in stateCol) {
      col.sort = stateCol.sort ?? undefined
      col.sortOrder = stateCol.sortOrder ?? undefined
    }

    // (a column given as a `TableColumn` always has the list)
    const defaultFilters = propsCol?.filters?.length ? propsCol.filters : apiCol?.filters

    col.misc = {
      ...col.misc,
      isApiCol: !!apiCol,
      isStateCol: !!stateCol,
      isPropsCol: !!propsCol,
    }

    const filters = getColumnFilters(defaultFilters ?? [], stateCol?.filters).map(f => new FilterItem({ format: col.format, filterFormat: col.filterFormat, customDbQueryFnc: col.customDbQueryFnc, ...f }))

    return new TableColumn({ ...col, filters })
  }).filter(Boolean) as TableColumn<any>[]
}
