import type { InjectionKey, Ref, ShallowRef } from 'vue'
import type { useListStore } from '../stores/list.store'
import type { IListItem } from '../types/list-item.type'

/**
 * A List inside a ui-sdk Combobox (a Selector's menu): the combobox owns the keyboard, the highlight and the ARIA
 * of the search input and the options; the List keeps its data (loading, search, groups, adding), its rows' content
 * and its slots. Provided by the component that renders the Combobox around the List
 */
export type IListCombobox = {
  /**
   * The List's store, set by the List inside the combobox: its rows, selection and scroller drive the combobox
   */
  store: ShallowRef<ReturnType<typeof useListStore> | undefined>

  /**
   * The search the List's items were last loaded for (with a remote search). The items outlive the List, which leaves
   * the page with the menu
   */
  loadedSearch: Ref<string | undefined>

  /**
   * The rows pressed while the combobox would not report a change (picking the single selected option again)
   */
  onRowPress?: (item: IListItem) => void
}

export const LIST_COMBOBOX_KEY: InjectionKey<IListCombobox> = Symbol('listCombobox')

export function useListCombobox() {
  return inject(LIST_COMBOBOX_KEY, undefined)
}
