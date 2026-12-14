// Functions
import { attachPointerDrag } from '../../../functions/pointer-drag'
import type { IDragPoint } from '../../../functions/pointer-drag'
import { getListItemKey } from '../../List/functions/helpers'
import { tableRowRange } from '../functions/table-row-range'

// Store
import type { useTableStore } from '../stores/table.store'

/** A row's selection checkbox cell (the row view) */
const CHECKBOX_CELL = '.td[data-field="_selectable"][data-key]'

/**
 * Selects a range of rows over the selection checkboxes (row view, multi selection):
 * - a mouse or pen drag from a checkbox gives every row it passes, back to where it started, the state the first
 *   checkbox gets (a drag from a checked row clears). The rows show it while dragging, Escape puts them back, and the
 *   release applies it once, each row through `onSelect`
 * - Shift-click on a checkbox gives the rows from the last checkbox clicked to this one the state this one gets
 *
 * Touch keeps scrolling: a finger on the checkboxes only toggles them one by one.
 */
export function useTableSelectionRange(store: ReturnType<typeof useTableStore>) {
  const {
    tableEl,
    virtualScrollEl,
    navigableRows,
    rowKey,
    selectionConfig,
    isCardView,
    cellEdit,
    selectionDraft,
    isRowSelected,
    selectRows,
  } = store

  // The row key of the last checkbox clicked or dragged from, where a Shift-click range starts
  let anchor: string | undefined

  // A range waits for an async `onSelect`: its rows keep showing the draft, and no other range starts meanwhile
  let isApplying = false

  function canSelectRange() {
    const config = selectionConfig.value

    return !!config?.enabled && !!config.multi && !isCardView.value && !cellEdit.value.length && !isApplying
  }

  async function applyRange(rows: IItem[], selected: boolean) {
    const draft = selectionDraft.value
    isApplying = true

    try {
      await selectRows(rows, selected)
    } finally {
      isApplying = false

      if (selectionDraft.value === draft) {
        selectionDraft.value = undefined
      }
    }
  }

  // A checkbox cell of this table, not of a table in a row detail (nor of the table around this one)
  function isOwnCell(cell: Element) {
    return cell.closest('[data-slot="table"]') === tableEl.value
  }

  function getCheckboxCell(target: EventTarget | null) {
    const cell = target instanceof Element ? target.closest<HTMLElement>(CHECKBOX_CELL) : null

    return cell && isOwnCell(cell) ? cell : undefined
  }

  // The selectable row a checkbox cell stands for
  function getCellRow(cell: HTMLElement | undefined) {
    const key = cell?.dataset.key
    const row = isNil(key)
      ? undefined
      : navigableRows.value.find(row => String(get(row, rowKey.value)) === key)

    return row && !selectionConfig.value?.disabled?.(row) ? row : undefined
  }

  function getRange(from: string, to: string) {
    return tableRowRange(navigableRows.value, { key: rowKey.value, from, to })
  }

  // SECTION Drag
  let press: { key: string, x: number, selected: boolean } | undefined
  let current: string | undefined

  /**
   * The checkbox cell under the pointer, in the column the drag started in. Above or below the rows, the first or last
   * one shown; over something else (a pinned group row, a detail line), the nearest one, which may scroll under it
   */
  function findCell(point: IDragPoint) {
    const scroller = virtualScrollEl.value?.element as HTMLElement | undefined
    const box = scroller?.getBoundingClientRect()
    const y = box ? Math.min(Math.max(point.y, box.top + 1), box.bottom - 1) : point.y
    const hit = getCheckboxCell(document.elementFromPoint(press!.x, y))

    if (hit || !box) {
      return hit
    }

    const cells = Array.from(tableEl.value?.querySelectorAll<HTMLElement>(CHECKBOX_CELL) ?? [])
      .filter(cell => {
        const rect = cell.getBoundingClientRect()

        return isOwnCell(cell) && rect.bottom > box.top && rect.top < box.bottom
      })

    if (point.y < box.top) {
      return cells[0]
    }

    if (point.y > box.bottom) {
      return cells.at(-1)
    }

    const distance = (cell: HTMLElement) => {
      const rect = cell.getBoundingClientRect()

      return Math.abs((rect.top + rect.bottom) / 2 - y)
    }

    return cells.reduce<HTMLElement | undefined>((nearest, cell) => {
      return !nearest || distance(cell) < distance(nearest) ? cell : nearest
    }, undefined)
  }

  function showRange() {
    const range = press && current ? getRange(press.key, current) : undefined

    if (!range) {
      return
    }

    const key = selectionConfig.value?.selectionKey ?? rowKey.value

    selectionDraft.value = {
      keys: new Set(range.map(row => String(getListItemKey(row, key)))),
      selected: press!.selected,
    }
  }

  let cancelDrag: (() => void) | undefined

  watch(tableEl, (el, _, onCleanup) => {
    if (!el) {
      return
    }

    const drag = attachPointerDrag(el, {
      preview: false,
      scroller: () => virtualScrollEl.value?.element as HTMLElement | undefined,
      // The checkbox column sits at the left edge: sideways auto-scroll would move a pinned column's neighbours
      autoScrollAxis: 'y',
      accepts: ev => {
        const cell = getCheckboxCell(ev.target)
        const row = getCellRow(cell)

        if (ev.pointerType === 'touch' || !canSelectRange() || !cell || !row) {
          return false
        }

        const box = cell.getBoundingClientRect()
        press = { key: cell.dataset.key!, x: box.left + box.width / 2, selected: !isRowSelected(row) }

        return true
      },
      onStart: () => {
        anchor = press!.key
        current = press!.key
        showRange()
      },
      onMove: point => {
        const key = findCell(point)?.dataset.key

        if (key && key !== current) {
          current = key
          showRange()
        }
      },
      onEnd: canceled => {
        const range = !canceled && press && current ? getRange(press.key, current) : undefined
        const selected = !!press?.selected

        press = undefined
        current = undefined

        if (range) {
          void applyRange(range, selected)
        } else {
          selectionDraft.value = undefined
        }
      },
    })

    cancelDrag = drag.cancel

    onCleanup(() => {
      cancelDrag = undefined
      drag.release()
      selectionDraft.value = undefined
    })
  }, { immediate: true })

  // The rows changed under a running drag (sorted, filtered, more loaded): show the range as it is now, or give the
  // drag up when its first or current row is gone
  watch(navigableRows, () => {
    if (!press || !current) {
      return
    }

    if (getRange(press.key, current)) {
      showRange()
    } else {
      cancelDrag?.()
    }
  })
  // !SECTION

  // SECTION Shift-click
  // The checkbox itself, not the padding of its cell (a click there selects the cell)
  function getClickedCheckboxCell(target: EventTarget | null) {
    return target instanceof Element && target.closest('[data-slot="checkbox"]') ? getCheckboxCell(target) : undefined
  }

  // Shift extends the text selection on the press: not over the checkboxes
  useEventListener(tableEl, 'mousedown', (ev: MouseEvent) => {
    if (ev.shiftKey && canSelectRange() && getClickedCheckboxCell(ev.target)) {
      ev.preventDefault()
    }
  })

  // Before the checkbox toggles its row: a Shift-click takes the range from the anchor instead
  useEventListener(tableEl, 'click', (ev: MouseEvent) => {
    const cell = getClickedCheckboxCell(ev.target)
    const row = getCellRow(cell)

    if (!cell || !row || !canSelectRange()) {
      return
    }

    const key = cell.dataset.key!

    if (!ev.shiftKey) {
      anchor = key

      return
    }

    const range = anchor ? getRange(anchor, key) : undefined

    ev.preventDefault()
    ev.stopPropagation()
    void applyRange(range ?? [row], !isRowSelected(row))

    if (!range) {
      anchor = key
    }
  }, { capture: true })
  // !SECTION
}
