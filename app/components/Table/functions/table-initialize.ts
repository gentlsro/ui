import { useTableAutoFit } from '../composables/useTableAutoFit'
import { useTableStore } from '../stores/table.store'

export function tableInitialize() {
  const { fitColumns } = useTableAutoFit()
  const tableStore = useTableStore()
  const {
    onDataFetchQueue,
    isInitialLoad,
    rows,
    loadData,
    loadMetaData,
    autofitConfig,
    visibleColumns,
  } = tableStore

  const isImmediate = loadData.value?.immediate || !rows.value.length
  const isMetaFetched = !!loadMetaData.value?.fnc
  const isDataFetched = !!loadData.value?.fnc && isImmediate

  function autoFit() {
    let mode: 'fit' | 'stretch' | 'justify' | 'fit-with-header' | null | undefined

    if (autofitConfig.value?.onInit === 'forced') {
      mode = autofitConfig.value.mode
    } else if (autofitConfig.value?.onInit === false) {
      return
    }

    if (visibleColumns.value.length > 15) {
      return
    }

    nextTick(() => fitColumns(undefined, { mode }))
  }

  // Nothing to load: the table is ready during setup, so the server renders its
  // rows instead of the loading overlay, and the client hydrates the same state
  if (!isMetaFetched && !isDataFetched) {
    // Without `loadMetaData.fnc`, this sets the empty API columns synchronously
    tableStore.fetchAndSetMetaData()
    isInitialLoad.value = false
    autoFit()

    return
  }

  // The server renders the loading state, the client loads the data once after
  // hydration (the server's result would be discarded, and it has no client auth)
  if (import.meta.server) {
    return
  }

  // A saved state set aside while hydrating is restored once mounted: the first
  // requests wait for it instead of loading the default state
  const { stateRestored } = tableStore
  const metaRequest = stateRestored
    ? stateRestored.then(() => tableStore.fetchAndSetMetaData())
    : tableStore.fetchAndSetMetaData()

  metaRequest
    .then(res => {
      // We may have returned a special property `_preventFetchData`, in which case
      // we do not fetch the data (for example in case we already got the data in the meta fetch)
      if (typeof res === 'object' && res?._preventFetchData) {
        // Fit columns even when the table is empty.
        autoFit()

        isInitialLoad.value = false

        onDataFetchQueue.value.push(tableStore.navigate)
        tableStore.runOnDataFetchQueue()

        return
      }

      if (loadData.value?.fnc && isImmediate) {
        tableStore.fetchAndSetData({ force: true })
          .then(() => {
            // Fit columns even when the table is empty.
            // NOTE: `isInitialLoad` is cleared by the store once the request
            // whose result is shown settles
            autoFit()
          })
      } else {
        autoFit()
        isInitialLoad.value = false
      }
    })
}
