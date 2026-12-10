import type { Required } from 'utility-types'

// Types
import type { ITableLayout } from '../types/table-layout.type'
import type { ITableApplyQueryParamsPayload } from './table-apply-query-params'

// Functions
import { tableSelectRow } from './table-select-row'
import { useTableAutoFit } from '../composables/useTableAutoFit'
import { tableApplyLayout } from './table-apply-layout'
import { tableApplyQueryParams } from './table-apply-query-params'
import type { tableBuildFetchPayload } from './table-build-fetch-payload'

// Store
import { useTableStore } from '../stores/table.store'

export function tableGetExposed() {
  const { fitColumns } = useTableAutoFit()
  const tableStore = useTableStore()
  const { rowKey, selectionConfig, selection, selectionByKey, virtualScrollEl } = tableStore

  return {
    // (the cached row details load again)
    refetch: (...args: Parameters<typeof tableStore.fetchAndSetData>) => {
      tableStore.dropRowDetails()

      return tableStore.fetchAndSetData(...args)
    },
    store: () => tableStore,
    fitColumns,
    applyLayout: (payload: { layout?: ITableLayout }) => tableApplyLayout({
      ...payload,
      getStore: () => tableStore,
    }),
    applyQueryParams: (payload: ITableApplyQueryParamsPayload): void => tableApplyQueryParams({
      ...payload,
      getStore: () => tableStore,
    }),
    getFetchPayload: (payload?: Partial<Parameters<typeof tableBuildFetchPayload>[0]>) => tableStore.getFetchPayload(payload),
    getVirtualScroller: () => virtualScrollEl.value,
    selectRow: (payload: Required<Partial<Parameters<typeof tableSelectRow>[0]>, 'row'>) => {
      const _payload = {
        ...payload,
        selection: payload.selection ?? selection,
        selectionByKey: payload.selectionByKey ?? (selectionByKey as unknown as Record<string, boolean>),
        selectionConfig: payload.selectionConfig ?? selectionConfig.value,
        rowKey: payload.rowKey ?? rowKey.value,
      }

      tableSelectRow(_payload)
    },
    cancelEdit: () => tableStore.cancelCellEdit(),

    // Row detail
    /** Opens, closes or toggles (`open` left out) a row's detail; runs `rowDetailConfig.onToggle` first */
    expandRow: (key: string | number, open?: boolean) => tableStore.expandRow(key, open),
    isRowExpanded: (row: IItem) => tableStore.isRowExpanded(row),
    /** The first 50 loaded expandable rows */
    expandAllRows: () => tableStore.expandAllRows(),
    collapseAllRows: () => tableStore.collapseAllRows(),
    /** Drops the row's cached `rowDetailConfig.load` result and loads it again */
    reloadRowDetail: (key: string | number) => tableStore.reloadRowDetail(key),
  }
}

export type TableExpose = ReturnType<typeof tableGetExposed>

export type ITableExposed = ReturnType<typeof tableGetExposed>
