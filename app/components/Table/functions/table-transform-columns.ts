// Types
import type { ITableProps } from '../types/table-props.type'
import type { IQueryBuilderItem } from '../../QueryBuilder/types/query-builder-item-props.type'

// Models
import { TableColumn } from '../models/table-column.model'

// Functions
import { tableExtractDataFromUrl } from './table-extract-data-from-url'
import { TABLE_HELPER_COL_SORT, tableCompareColumnsBySort } from './table-column-sort-key'

function getUsedProperties(payload: {
  shouldUrlBeUsed?: boolean
  shouldSchemaBeUsed?: boolean
  modifiers: ITableProps['modifiers']
  forceUrlUsage?: boolean
  defaultSchemaResult: ReturnType<typeof tableExtractDataFromUrl>
  urlResult: ReturnType<typeof tableExtractDataFromUrl>
  stateSchemaResult: ReturnType<typeof tableExtractDataFromUrl>
}) {
  const {
    shouldUrlBeUsed,
    shouldSchemaBeUsed,
    stateSchemaResult,
    defaultSchemaResult,
    urlResult,
    forceUrlUsage,
    modifiers,
  } = payload

  const isUrlUsed = shouldUrlBeUsed
    && (forceUrlUsage
      || urlResult.filters.length
      || urlResult.sort.length
      || urlResult.groupBy !== null
      || urlResult.queryBuilder.length
      || urlResult.visibleColumns.length
      || urlResult.search !== null
      || urlResult.pagination.skip !== undefined
      || urlResult.pagination.take !== undefined)

  const isSchemaUsed = shouldSchemaBeUsed
    && (defaultSchemaResult.filters.length
      || defaultSchemaResult.sort.length
      || defaultSchemaResult.groupBy !== null
      || defaultSchemaResult.queryBuilder.length
      || defaultSchemaResult.visibleColumns.length)

  const isUrlResultUsed = isUrlUsed && (modifiers?.useUrl || forceUrlUsage)
  const result = isUrlResultUsed
    ? urlResult
    : defaultSchemaResult

  // Special case, if the URL doesn't define any visible columns, we try to use
  // the columns from default schema
  if (!result.visibleColumns.length && defaultSchemaResult.visibleColumns.length) {
    result.visibleColumns = defaultSchemaResult.visibleColumns
  }

  // Restore pagination from local storage only when the URL is not the source.
  // URL skip/take must win over stored pagination (e.g. another tab on page 10).
  const isStateSchemaUsed = stateSchemaResult.pagination.skip !== undefined || stateSchemaResult.pagination.take !== undefined
  const isDefaultSchemaUsed = defaultSchemaResult.pagination.skip !== undefined || defaultSchemaResult.pagination.take !== undefined

  if (isStateSchemaUsed && !isDefaultSchemaUsed && !isUrlResultUsed) {
    result.pagination = stateSchemaResult.pagination
  }

  return {
    isUrlUsed: !!isUrlUsed,
    isSchemaUsed: !!isSchemaUsed,
    isUrlResultUsed: !!isUrlResultUsed,
    result,
  }
}

/**
 * Transforms the columns based on the configuration in the schema or URL
 */
export function tableTransformColumns(payload: {
  internalColumns: TableColumn<any>[]
  modifiers: ITableProps['modifiers']
  shouldUrlBeUsed?: boolean
  shouldSchemaBeUsed?: boolean
  forceUrlUsage?: boolean
  urlSchema: URLSearchParams | string
  defaultSchema: URLSearchParams | string
  stateSchema?: URLSearchParams | string
  initialSchemaConfig?: ITableProps['initialSchemaConfig']
}) {
  const {
    internalColumns,
    modifiers,
    urlSchema,
    shouldUrlBeUsed = true,
    shouldSchemaBeUsed = true,
    initialSchemaConfig,
    defaultSchema,
    stateSchema,
    forceUrlUsage,
  } = payload

  // Create a copy of the columns
  let _columns = internalColumns.map(col => new TableColumn(col))

  if (!shouldUrlBeUsed && !shouldSchemaBeUsed && !initialSchemaConfig?.schema) {
    _columns = _columns.toSorted(tableCompareColumnsBySort)

    return { columns: _columns, queryBuilder: [], groupBy: null }
  }

  // Initial schema
  let initialParams: URLSearchParams | undefined

  if (initialSchemaConfig?.schema) {
    initialParams = new URLSearchParams(initialSchemaConfig.schema)

    // Merge with state schema
    if (initialSchemaConfig.mergeWith === 'state' && stateSchema) {
      const stateParams = new URLSearchParams(stateSchema)

      if (initialSchemaConfig.mergeFnc) {
        initialParams = initialSchemaConfig.mergeFnc(initialParams, stateParams)
      } else {
        initialParams.forEach((value, key) => {
          stateParams.set(key, value)
        })

        initialParams = stateParams
      }
    }

    // Merge with default schema
    else if (initialSchemaConfig.mergeWith === 'defaultSchema' && defaultSchema) {
      const defaultParams = new URLSearchParams(defaultSchema)

      if (initialSchemaConfig.mergeFnc) {
        initialParams = initialSchemaConfig.mergeFnc(initialParams, defaultParams)
      } else {
        initialParams.forEach((value, key) => {
          defaultParams.set(key, value)
        })

        initialParams = defaultParams
      }
    }
  }

  // State schema result
  const stateSchemaResult = tableExtractDataFromUrl({
    columns: _columns,
    modifiers,
    searchParams: stateSchema,
  })

  // Default schema result
  const defaultSchemaResult = tableExtractDataFromUrl({
    columns: _columns,
    modifiers,
    searchParams: defaultSchema,
  })

  // URL schema result
  const urlResult = tableExtractDataFromUrl({
    columns: _columns,
    modifiers,
    searchParams: initialParams ?? urlSchema,
  })

  const { result, isUrlUsed, isSchemaUsed, isUrlResultUsed } = getUsedProperties({
    shouldUrlBeUsed,
    shouldSchemaBeUsed,
    defaultSchemaResult,
    stateSchemaResult,
    urlResult,
    modifiers,
    forceUrlUsage: forceUrlUsage || !!initialParams,
  })

  if (!isSchemaUsed && !isUrlUsed) {
    _columns = _columns.toSorted(tableCompareColumnsBySort)

    return {
      columns: _columns,
      queryBuilder: result.queryBuilder,
      pagination: result.pagination,
      groupBy: null,
    }
  }

  const { filters, queryBuilder, sort, visibleColumns } = result
  const _visibleColumns = visibleColumns.map(col => modifiers?.caseInsensitive ? col.toLowerCase() : col)

  // Handle order of the columns, their visibility, filters and sorting
  _columns = _columns
    .map(col => {
      const colField = modifiers?.caseInsensitive ? col.field.toLowerCase() : col.field

      // Order and visibility
      if (_visibleColumns.length) {
        // Order of the columns and their visibility
        const orderIdx = col.isHelperCol ? TABLE_HELPER_COL_SORT : _visibleColumns.indexOf(colField)
        const isVisible = col.isHelperCol || orderIdx > -1

        // Helper columns carry their position, so `isHelperCol` wins over `nonInteractive`
        col.hidden = col.nonInteractive ? col.hidden : !isVisible
        // A hidden column has no position, so it sorts last, as in the session and the saved state
        col._internalSort = col.nonInteractive && !col.isHelperCol
          ? (col._internalSort ?? Number.MAX_SAFE_INTEGER)
          : (isVisible ? orderIdx : undefined)
      }

      // Sorting
      const sortItem = sort.find(s => {
        const sortField = modifiers?.caseInsensitive
          ? s.field.toLowerCase()
          : s.field

        return sortField === colField
      })

      col.sort = sortItem?.sort
      col.sortOrder = sortItem?.sortOrder

      // Filtering
      const filterItems = (filters as IQueryBuilderItem[])
        .filter(f => {
          const fField = modifiers?.caseInsensitive
            ? f.field.toLowerCase()
            : f.field

          const fFilterField = modifiers?.caseInsensitive && f.filterField
            ? f.filterField.toLowerCase()
            : f.filterField

          return fField === colField || fFilterField === colField
        })

      // First, we add the predefined filters
      col.filters = col.filtersPredefined ?? []

      // Then, we add the filters from the URL / schema and possibly merge the
      // filters from the URL / schema with the predefined filters (based on comparator)
      const toMerge: FilterItem[] = []

      col.filters = [
        ...col.filters,
        ...filterItems
          .map(filter => {
            const parseValueOptions = {
              dateFormat: 'YYYY-MM-DD',
              comparator: filter.comparator,
            }
            const colProps = pick(col, [
              'field',
              'filterField',
              'dataType',
              'format',
              'filterFormat',
              'customDbQueryFnc',
            ])

            let value: any

            if (Array.isArray(filter.value)) {
              value = filter.value.map(v => parseValue(v, col.dataType, parseValueOptions))
            } else {
              value = parseValue(filter.value, col.dataType, parseValueOptions)
            }

            const filterModel = new FilterItem({ ...filter, ...colProps, value })

            // We mark the filter as predefined if it's part of the predefined filters
            // to later merge them (the values) together and eventually remove the non-predefined filters
            const isPartOfPredefined = col.filtersPredefined
              ?.some(f => f.comparator === filter.comparator)

            if (isPartOfPredefined) {
              filterModel.misc = { isPredefined: true }
              // toMerge.push(filterModel)
            }

            return filterModel
          })
          .filter(f => !f.misc?.isPredefined),
      ]

      // We overwrite the values of the filters with the same comparator
      toMerge.forEach(f => {
        const filterWithSameComparator = col.filters.find(f2 => f2.comparator === f.comparator)

        if (filterWithSameComparator) {
          filterWithSameComparator.value = f.value
        }
      })

      return col
    })
    .toSorted(tableCompareColumnsBySort)

  return {
    queryBuilder,
    columns: _columns,
    search: result.search,
    // A schema or URL without `group=` ungroups, as one without `order=` clears the sort; `null` when neither applies
    // (a URL the table does not read keeps the `v-model:group-by` levels)
    groupBy: isUrlResultUsed || isSchemaUsed ? (result.groupBy ?? []) : null,
    filtersUsed: !!filters.length,
    sortUsed: !!sort.length,
    selectUsed: !!visibleColumns.length,
    queryBuilderUsed: !!queryBuilder.length,
    pagination: result.pagination,
    isSchemaUsed,
    isUrlUsed,
  }
}
