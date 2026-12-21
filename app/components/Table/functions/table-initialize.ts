import type { ITableProps } from '../types/table-props.type'
import { useTableAutoFit } from '../composables/useTableAutoFit'
import { useTableStore } from '../stores/table.store'

export function tableInitialize() {
  const { fitColumns } = useTableAutoFit()
  const tableStore = useTableStore()
  const {
    isInitialLoad,
    rows,
    loadData,
    autofitConfig,
    visibleColumns,
    isCardView,
  } = tableStore

  const isImmediate = loadData.value?.immediate || !rows.value.length
  const isDataFetched = !!loadData.value?.fnc && isImmediate

  let fit: (() => void) | undefined

  function autoFit() {
    let mode: NonNullable<ITableProps['autoFit']>['mode']

    if (autofitConfig.value?.onInit === 'forced') {
      mode = autofitConfig.value.mode
    } else if (autofitConfig.value?.onInit === false) {
      return
    }

    if (visibleColumns.value.length > 15) {
      return
    }

    fit = () => {
      fit = undefined
      nextTick(() => fitColumns(undefined, { mode }))
    }

    if (!isCardView.value) {
      fit()
    }
  }

  // Cards have no column widths: the first fit waits until the table is wide enough for columns
  watch(isCardView, isCardView => {
    if (!isCardView) {
      fit?.()
    }
  })

  // Nothing to load: the table is ready during setup, so the server renders its
  // rows instead of the loading overlay, and the client hydrates the same state
  if (!isDataFetched) {
    // No first call brings metadata: the table's own columns
    tableStore.applyMetaData()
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
  // request waits for it instead of loading the default state. Its answer may bring
  // the columns and layouts, and the store asks again when they change the query
  // NOTE: Never during setup ~ a request that starts before the hydration would show its
  // loading state in the markup the client hydrates
  const { stateRestored } = tableStore
  const dataRequest = (stateRestored ?? Promise.resolve())
    .then(() => tableStore.fetchAndSetData({ force: true }))

  // Fit columns even when the table is empty.
  // NOTE: `isInitialLoad` is cleared by the store once the request
  // whose result is shown settles
  dataRequest.then(() => autoFit())
}
