// Types
import type { ITableProps } from '../types/table-props.type'
import type { ITableLayout } from '../types/table-layout.type'
import type { ITableFetchPayload } from '../types/table-fetch-payload.type'

// Functions
import { tableSerializeData } from './table-serialize-data'
import { tableBuildQueryParams } from './table-build-query-params'

export function layoutNameTaken(layouts: ITableLayout[], layout: ITableLayout) {
  return layouts.some(item => item.id !== layout.id && item.name.trim() === layout.name?.trim())
}

export async function tableSaveLayout(payload: {
  /**
   * The row key
   */
  rowKey: string

  /**
   * The table payload
   */
  tablePayload: ITableFetchPayload

  /**
   * Currently selected layout
   */
  layout: ITableLayout

  /**
   * Which parts of the layout to save
   */
  toSave?: Array<'columns' | 'filters' | 'sorting' | 'grouping' | 'quickFilters' | ''>
  quickFilters?: readonly string[]

  /**
   * Modifiers for the table functions
   */
  modifiers?: ITableProps['modifiers']

  /**
   * Custom data provided from the table store
   */
  customData: IItem

  /**
   * Whether the layout is public
   */
  isPublic?: boolean

  /**
   * Whether the layout is default
   */
  isDefault?: boolean

  /**
   * Handle request function
   */
  fn: (fnc: AsyncFunction<any>) => Promise<any>

  /**
   * Currently available layouts
   */
  layouts: ITableLayout[]
}) {
  const {
    layout,
    layouts,
    modifiers,
    tablePayload,
    toSave,
    isDefault,
    isPublic,
    rowKey,
  } = payload

  if (layoutNameTaken(layouts, layout)) {
    throw new Error('Duplicate table layout name')
  }

  const existingLayout = layouts.find(item => item.id === layout.id)
  layout.name = layout.name.trim()

  const { buildParams = tableBuildQueryParams } = modifiers ?? {}
  const { tableData } = tablePayload

  const {
    filters: filtersSerialized,
    select: selectSerialized,
    sorting: sortingSerialized,
    queryBuilder: queryBuilderSerialized,
  } = tableSerializeData({
    rowKey,
    columns: tableData.columns,
    modifiers,
    queryBuilder: tableData.queryBuilder,
  })

  const schema = buildParams({
    filters: toSave?.includes('filters') ? filtersSerialized : undefined,
    queryBuilder: toSave?.includes('filters') ? queryBuilderSerialized : undefined,
    select: toSave?.includes('columns') ? selectSerialized : undefined,
    sorting: toSave?.includes('sorting') ? sortingSerialized : undefined,
    groupBy: toSave?.includes('grouping') ? tablePayload.queryParams?.get('group') ?? undefined : undefined,
  })

  if (toSave?.includes('quickFilters')) {
    schema.set('quickFilters', JSON.stringify(payload.quickFilters ?? []))
  }

  layout.schema = schema.toString()

  if (isDefault) {
    for (const other of layouts) {
      if (other.isDefault && other !== existingLayout) {
        other.isDefault = false
      }
    }
  }

  layout.isDefault = isDefault
  layout.isPublic = isPublic

  if (existingLayout) {
    Object.assign(existingLayout, layout)

    return
  } else {
    layout.id = generateUUID()
  }

  layouts.push(layout)
}
