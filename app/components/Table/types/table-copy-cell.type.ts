// Types
import type { IRowColumn } from './table-row-column.type'

export type ITableCopyCell = {
  /**
   * The hovered cell
   */
  el: HTMLElement

  /**
   * Returns the current data of the cell, nothing when it can't be copied (e.g. while being edited)
   */
  getColumn: () => IRowColumn | undefined
}
