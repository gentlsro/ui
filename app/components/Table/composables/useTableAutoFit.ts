// Models
import type { TableColumn } from '../models/table-column.model'

// Store
import { useTableStore } from '../stores/table.store'

// Provide / Inject
import { tableMeasurementsKey } from '../provide/table.provide'

export function useTableAutoFit() {
  // Store
  const { uiState } = storeToRefs(useUIStore())
  const {
    autofitConfig,
    rows,
    internalColumns,
    minimumColumnWidth,
    tableEl,
    virtualScrollEl,
    visibleColumns,
    uiConfig,
  } = useTableStore()

  const measurements = injectLocal(tableMeasurementsKey)!

  async function fitColumns(
    ev?: Partial<Pick<PointerEvent, 'shiftKey' | 'ctrlKey' | 'metaKey'>>,
    options?: { mode?: 'fit' | 'stretch' | 'justify' | 'fit-with-header' | 'fill' | null },
  ) {
    if (import.meta.server) {
      return
    }

    const { mode = uiState.value.table?.fit } = options ?? {}
    // (it measures the rendered table: the server's render has none, the browser's setup fits it after hydration)
    if (import.meta.server || (!ev && !mode)) {
      return
    }

    let isStretch = mode === 'stretch'
    let isJustify = mode === 'justify'

    if (ev) {
      isStretch = !!ev?.shiftKey
      isJustify = !!(ev?.ctrlKey || ev?.metaKey)
    }

    const scope = tableEl.value
    if (!scope?.isConnected) {
      return
    }

    const resizableColumns = visibleColumns.value
      .filter(col => col.resizable && !col.isHelperCol)
      .slice(0, 25)

    // Empty tables render .table-empty instead of the row scroller.
    const containerEl = virtualScrollEl.value?.element
      ?? scope.querySelector('.table-empty')
      ?? scope

    const fixedColsWidth = [
      ...internalColumns.value.filter(col => col.isHelperCol),
      ...visibleColumns.value.filter(col => !col.resizable && !col.isHelperCol),
    ].reduce((agg, col) => agg + col.getWidth(scope), 0)

    const availableWidth = ((containerEl as Element).clientWidth ?? 0) - fixedColsWidth

    // Fill ~ every column as wide as its content and header need, text columns take the rest
    if (mode === 'fill' && !ev) {
      await fillColumns({ columns: resizableColumns, availableWidth, scope })
    }

    // Justify columns ~ will try to distribute the space evenly between all columns
    else if (isJustify) {
      let colsTotalWidth = resizableColumns.reduce((agg, col) => {
        const colWidth = col.getWidth(scope)
        agg += colWidth

        return agg
      }, 0)

      colsTotalWidth = Math.max(colsTotalWidth, availableWidth)
      const columnWidth = colsTotalWidth / resizableColumns.length

      resizableColumns.forEach(col => {
        const colWidth = Math.max(columnWidth, col.minWidth || 0, minimumColumnWidth.value)

        col.width = `${colWidth}px`
      })
    }

    // Stretch columns ~ will try to fit the columns based on their content and then stretch it
    // across the available table width
    else if (isStretch) {
      for await (const col of resizableColumns) {
        await col.autoFit({
          rows: rows.value,
          measurements,
          tableMinColWidth: minimumColumnWidth.value,
          autofitConfig: { ...autofitConfig.value, mode },
          ui: uiConfig.value,
        })
        if (!scope.isConnected) {
          return
        }
      }

      // autoFit updates col.width before the DOM reflects the new width.
      const widths = resizableColumns.map(col => col.width?.endsWith('px')
        ? Number.parseFloat(col.width)
        : col.getWidth(scope))

      const colsTotalWidth = widths.reduce((agg, width) => agg + width, 0)

      // Keep existing widths if the columns already fill the table.
      if (colsTotalWidth && colsTotalWidth < availableWidth) {
        resizableColumns.forEach((col, index) => {
          const columnWidth = (availableWidth / colsTotalWidth) * widths[index]!
          const colWidth = Math.max(columnWidth, col.minWidth || 0, minimumColumnWidth.value)

          col.width = `${colWidth}px`
        })
      }
    }

    // Fit columns ~ will try to fit the columns based on their content
    else {
      for await (const col of resizableColumns) {
        await col.autoFit({
          rows: rows.value,
          measurements,
          tableMinColWidth: minimumColumnWidth.value,
          autofitConfig: { ...autofitConfig.value, mode },
          ui: uiConfig.value,
        })
        if (!scope.isConnected) {
          return
        }
      }
    }

    // Trigger the reactivity on columns
    internalColumns.value = [...internalColumns.value]

    requestAnimationFrame(() => {
      if (scope.isConnected) {
        virtualScrollEl.value?.rerender(true)
      }
    })
  }

  /**
   * Sizes the columns like a data table: each column gets the width its content and header need (between the table's
   * minimum and a maximum), and the columns of free text take what is left. When the columns do not fit, the free text
   * columns give up width first, down to `FREE_TEXT_FLOOR` (truncated, the full value in a tooltip), and then the table
   * scrolls sideways: numbers, dates, chips and IDs keep their width.
   * A column with a width keeps it: px as given, a percentage as its share of the table, never narrower than its
   * content needs (or its free text floor), so shares that do not fit scroll instead of cutting every cell.
   */
  async function fillColumns(payload: {
    columns: TableColumn[]
    availableWidth: number
    scope: ParentNode
  }) {
    const { columns, scope } = payload
    const { maxColumnWidthChars = 100, rowsLimit = 80 } = autofitConfig.value ?? {}
    const tableMin = minimumColumnWidth.value
    const maxWidth = maxColumnWidthChars * 6 + 20
    const sample = rows.value.slice(0, rowsLimit)
    const rowActionsEl = unrefElement(tableEl.value)?.querySelector<HTMLElement>('.row-actions-header')
    const availableWidth = payload.availableWidth - (rowActionsEl?.offsetWidth ?? 0)

    const sized = []

    for await (const col of columns) {
      const share = !col.autoWidth && col.originalWidth.trim().endsWith('%')
        ? Number.parseFloat(col.originalWidth) / 100
        : undefined

      // An author's width is kept as it is (12rem stays 12rem: only its rendered px count here)
      if (!col.autoWidth && share === undefined) {
        const width = col.width.trim().endsWith('px') ? Number.parseFloat(col.width) : col.getWidth(scope)

        sized.push({ col, width: Math.max(width, col.minWidth || 0), floor: 0, isText: false, isFixed: true, keep: true })
        continue
      }

      const measured = await col.measure({ rows: sample, measurements, ui: uiConfig.value, rowsLimit })

      // (the table went away, or measuring is not possible here)
      if (!measured) {
        return
      }

      const { content, header } = measured
      const least = Math.max(tableMin, col.minWidth || 0, header)
      const natural = Math.ceil(Math.max(least, Math.min(sample.length ? content : 0, maxWidth)))
      const isText = isFreeText(col, sample)
      const floor = isText ? Math.max(least, Math.min(natural, FREE_TEXT_FLOOR)) : natural
      const width = share === undefined ? natural : Math.max(floor, Math.floor(share * availableWidth))

      sized.push({ col, width, floor, isText, isFixed: share !== undefined, keep: false })
    }

    const flexible = sized.filter(item => !item.isFixed)
    const total = sized.reduce((agg, item) => agg + item.width, 0)

    // Room left: to the free text columns, or to every fitted column when there are none
    if (total < availableWidth && flexible.length) {
      const growing = flexible.some(item => item.isText) ? flexible.filter(item => item.isText) : flexible
      const growingWidth = growing.reduce((agg, item) => agg + item.width, 0)
      const room = availableWidth - total

      growing.forEach(item => {
        // (rounded down: a fraction of a pixel over the table's width shows a scrollbar)
        item.width += Math.floor(room * item.width / growingWidth)
      })
    }

    // Too wide: the free text columns give up width down to their floor, the table scrolls for the rest
    else if (total > availableWidth) {
      const shrinking = flexible.filter(item => item.isText && item.width > item.floor)
      const spare = shrinking.reduce((agg, item) => agg + item.width - item.floor, 0)
      const cut = Math.min(spare, total - availableWidth)

      shrinking.forEach(item => {
        item.width -= Math.ceil(cut * (item.width - item.floor) / spare)
      })
    }

    sized.filter(item => !item.keep).forEach(item => {
      item.col.width = `${item.width}px`
    })
  }

  return { fitColumns }
}

/** The narrowest a column of free text gets before the table scrolls sideways */
const FREE_TEXT_FLOOR = 160

/**
 * Whether the column holds free text (names, descriptions) that may be truncated, not numbers, dates, IDs or chips:
 * a text column, not styled as a chip, with some long value of several words
 */
function isFreeText(col: TableColumn, rows: IItem[]) {
  if (col.dataType && !['string', 'stringSimple'].includes(col.dataType)) {
    return false
  }

  const isChip = rows.some(row => {
    const style = (typeof col.cellStyle === 'function' ? col.cellStyle(row) : col.cellStyle) ?? {}

    return !!(style.backgroundColor || style.background || style.borderRadius)
  })

  // (at least 20 characters: shorter values of several words are labels or dates shown as text, "Under review",
  // "September 30, 2026")
  return !isChip && rows.some(row => {
    const text = String(col.formatForWidth(row) ?? '').trim()

    return text.length >= 20 && /\S\s+\S/.test(text)
  })
}
