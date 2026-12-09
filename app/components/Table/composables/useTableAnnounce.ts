import { announce } from '@ui-sdk/core'

// Store
import { useTableStore } from '../stores/table.store'

/**
 * Tells screen readers how many rows a search or filter change left, once its rows arrive
 * (the Table has no live region of its own: ui-sdk's announcer is shared by the page)
 */
export function useTableAnnounce() {
  const {
    search,
    filtersSerialized,
    queryBuilderSerialized,
    isInitialLoad,
    totalRows,
    rows,
    loadData,
    onDataFetchQueue,
  } = useTableStore()

  let isPending = false

  function announceRows() {
    if (!isPending || !import.meta.client) {
      return
    }

    isPending = false
    announce($t('table.rowsFound', { count: totalRows.value || rows.value.length }))
  }

  watch([search, filtersSerialized, queryBuilderSerialized], () => {
    if (isInitialLoad.value || isPending) {
      return
    }

    isPending = true

    // With `loadData`, once the rows of the change's request are set (it may start later: the search is
    // debounced); without it, the table has filtered its rows by the next tick
    if (loadData.value?.fnc) {
      onDataFetchQueue.value.push(announceRows)
    } else {
      nextTick(announceRows)
    }
  })
}
