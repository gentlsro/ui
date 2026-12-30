export type ITableCopyCell = {
  /** The hovered cell */
  el: HTMLElement

  /** The value to copy; nothing when the cell can't be copied (e.g. while it is edited) */
  getCopyValue: () => { value: unknown } | undefined
}
