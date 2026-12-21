import { defineAsyncComponent } from 'vue'

/** A cell's editor: the inputs and the Selector load only for a table that edits */
export const TableCellEditor = defineAsyncComponent(() => import('../TableCellEditor.vue'))

/** Loads the editor ahead of the first edit, which then opens it in the same tick */
export function preloadTableCellEditor() {
  void (TableCellEditor as { __asyncLoader?: () => Promise<unknown> }).__asyncLoader?.()
}
