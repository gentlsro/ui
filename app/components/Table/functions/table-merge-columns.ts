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
    const col = mergeDeepWith({}, [apiCol, propsCol, stateCol], keepComponentRaw) as TableColumn<any>

    col.misc = {
      ...col.misc,
      isApiCol: !!apiCol,
      isStateCol: !!stateCol,
      isPropsCol: !!propsCol,
    }

    const filters = col.filters?.map(f => new FilterItem({ format: col.format, filterFormat: col.filterFormat, customDbQueryFnc: col.customDbQueryFnc, ...f })) ?? []

    return new TableColumn({ ...col, filters })
  }).filter(Boolean) as TableColumn<any>[]
}
