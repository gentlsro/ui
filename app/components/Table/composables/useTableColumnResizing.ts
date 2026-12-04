import { klona } from 'klona/full'

// Types
import type { IActiveTableSplitter, ITableSplitter } from '../types/table-splitter.type'

// Provide / Inject
import { tableSlotsKey } from '../provide/table.provide'

// Store
import { useTableStore } from '../stores/table.store'

export function useTableColumnResizing() {
  const tableSlots = inject(tableSlotsKey)

  // Store
  const {
    virtualScrollEl,
    autofitConfig,
    rows,
    headerEl,
    minimumColumnWidth,
    internalColumns,
    visibleColumns,
    uiConfig,
    emits,
  } = useTableStore()

  // Splitters (for resizing columns)
  let pageX = 0

  // State
  const splitterJustClicked = refAutoReset(false, 500)
  const activeSplitter = ref<IActiveTableSplitter>()

  const columnSplitters = computed(() => {
    const splitters: ITableSplitter[] = []

    if (!visibleColumns.value.length) {
      return splitters
    }

    let lastLeftPosition = 0

    visibleColumns.value
      .forEach(col => {
        const colWidth = col._width
        lastLeftPosition += colWidth

        if (col.isHelperCol || !col.resizable) {
          return
        }

        splitters.push({
          field: col.field as string,
          left: lastLeftPosition,
          column: col,
        })
      })

    return splitters
  })

  async function handleSplitterPointerDown(
    splitter: ITableSplitter,
    ev: PointerEvent,
  ) {
    const col = visibleColumns.value.find(c => c.field === splitter.field)

    if (!col) {
      return
    }

    const colWidth = col._width

    // Handle double-click ~ resize to fit
    if (col && splitterJustClicked.value) {
      const slotRenderFnc = tableSlots?.[col.field]

      await col.autoFit({
        rows: rows.value,
        slotRenderFnc,
        tableMinColWidth: minimumColumnWidth.value,
        autofitConfig: autofitConfig.value,
        ui: uiConfig.value,
      })

      // Trigger the reactivity on columns
      internalColumns.value = [...internalColumns.value]

      return
    }

    const splitterCopy = klona(omit(splitter, ['column']))
    const headerDom = unrefElement(headerEl as any) as HTMLElement
    const { y: headerY, height: headerHeight } = headerDom.getBoundingClientRect()

    // The content can span thousands of offscreen rows. End the guide at the
    // scroll viewport instead, above the table footer.
    const bodyRect = headerDom.parentElement
      ?.querySelector('.virtual-scroll')
      ?.getBoundingClientRect()

    const guideHeight = bodyRect
      ? Math.max(headerHeight, bodyRect.bottom - headerY)
      : headerHeight

    pageX = ev.pageX

    activeSplitter.value = {
      ...splitterCopy,
      left: pageX,
      minLeft: ev.pageX - colWidth + minimumColumnWidth.value - 4, // 4px is the middle of the splitter
      top: headerY,
      height: guideHeight,
      column: col!,
      adjustedWidth: colWidth,
      originalWidth: colWidth,
    }

    document.documentElement.style.cursor = 'col-resize'
    document.documentElement.style.userSelect = 'none'

    document.documentElement.addEventListener(
      'pointermove',
      handleSplitterPointerMove,
    )
    document.documentElement.addEventListener(
      'pointerup',
      handleSplitterPointerUp,
    )

    splitterJustClicked.value = true
  }

  function handleSplitterPointerMove(ev: PointerEvent) {
    if (activeSplitter.value) {
      activeSplitter.value.left = Math.max(
        activeSplitter.value.minLeft!,
        ev.pageX,
      )

      activeSplitter.value.adjustedWidth
        = activeSplitter.value.originalWidth
          + activeSplitter.value.left
          - pageX
    }
  }

  function handleSplitterPointerUp() {
    const col = activeSplitter.value!.column

    // Set the width of the column we're resizing to the new width.
    // Frozen offsets follow it on their own (see `frozenOffsets` in the store)
    col.width = `${activeSplitter.value!.adjustedWidth}px`
    // A width the user chose is kept when the columns are fitted again
    col.autoWidth = false

    // Reset the active splitter
    const width = activeSplitter.value!.adjustedWidth
    activeSplitter.value = undefined

    document.documentElement.removeEventListener(
      'pointermove',
      handleSplitterPointerMove,
    )
    document.documentElement.removeEventListener(
      'pointerup',
      handleSplitterPointerUp,
    )

    nextTick(() => {
      document.documentElement.style.cursor = ''
      document.documentElement.style.userSelect = ''

      // Trigger the reactivity on columns
      internalColumns.value = [...internalColumns.value]

      virtualScrollEl.value?.rerender()
      emits.value.columnResize({
        column: col,
        columns: visibleColumns.value,
        width,
      })
    })
  }

  return {
    activeSplitter,
    columnSplitters,
    handleSplitterPointerDown,
  }
}
