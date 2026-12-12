// Types
import type { ITableLayout } from '../types/table-layout.type'

// Functions
import { tableLayoutQuickFilters } from './table-quick-filter-state'
import { tableOnLayoutApply } from './table-on-layout-apply'
import { tableTransformColumns } from './table-transform-columns'
import { queryBuilderInitializeItems } from '../../QueryBuilder/functions/query-builder-initialize-items'

// Store
import type { useTableStore } from '../stores/table.store'

export function tableApplyLayout(payload: {
  layout?: ITableLayout
  getStore: () => ReturnType<typeof useTableStore>
}) {
  let { layout, getStore } = payload

  const store = getStore()
  const {
    internalColumns,
    defaultLayout,
    modifiers,
    queryBuilder: queryBuilderStore,
  } = store

  const reset = !layout
  if (!layout) {
    // We reset filters, query builder, sorting and selection
    queryBuilderStore.value = queryBuilderInitializeItems()

    internalColumns.value.forEach(col => {
      if (!col.nonInteractive && !col.isHelperCol) {
        col.clearFilters()
        col.sort = undefined
        col.sortOrder = undefined
        col.hidden = store.propsColumns.value?.find(item => item.field === col.field)?.hidden
          ?? store.apiColumns.value?.find(item => item.field === col.field)?.hidden
          ?? false
      }
    })

    layout = defaultLayout.value
  }

  const { onLayoutApply = tableOnLayoutApply } = modifiers.value ?? {}
  const _layout = onLayoutApply({
    layout: layout as ITableLayout,
    columns: internalColumns.value,
    modifiers: modifiers.value,
    getStore: () => store,
  })

  const pins = tableLayoutQuickFilters(_layout?.schema)
  if ((pins || reset) && (store.features.value?.includes('quickFilters') || store.quickFilters.value)) {
    store.quickFilters.value = pins ?? [...store.defaultQuickFilters]
  }

  // A pins-only layout changes the toolbar without touching the current query.
  if (!reset && pins && new URLSearchParams(_layout?.schema).size === 1) {
    return false
  }

  const {
    columns,
    queryBuilder,
    groupBy,
  } = tableTransformColumns({
    internalColumns: internalColumns.value,
    modifiers: modifiers.value,
    defaultSchema: _layout?.schema ?? '',
    urlSchema: '',
    shouldUrlBeUsed: false,
  })

  internalColumns.value = columns
  queryBuilderStore.value = queryBuilder.length ? queryBuilder : queryBuilderInitializeItems()
  // A layout without `group=` ungroups, as one without `order=` clears the sort
  store.groupBy.value = groupBy ?? []

  return true
}
