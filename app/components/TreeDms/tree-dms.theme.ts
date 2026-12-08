// @unocss-include
import { tv } from '../../theme/tv'

/**
 * The TreeDms look: its own parts on top of the Tree's (pass those through `treeProps.ui`). The `ui` prop merges over
 * these slots: a class that conflicts with a default replaces it, the rest stays
 */
export const treeDmsTheme = tv({
  slots: {
    // (the search area: the search and the `search-below` slot)
    searchArea: 'flex flex-col',
    // (the bar above the search with the label and the actions)
    header: 'order-first mb-1 flex items-center rounded-t-custom bg-slate-700 py-1 pr-2 pl-3 text-white dark:bg-black',
    label: '',
    actions: 'ml-auto',
    // (a file or folder node's content)
    item: 'flex items-center gap-x-2 gap-y-0.5',
    icon: 'mt-px size-5 shrink-0 self-start',
    // (the name, edited in place)
    name: 'relative overflow-hidden rounded-custom px-1 text-sm outline-none',
    // (cancels creating a new item)
    cancelBtn: 'mr-1 ml-auto shrink-0 self-start bg-surface px-1.5 text-danger-ink',
    cancelBtnLabel: 'px-1.5 text-[0.625rem]!',
    // (the context menu's delete confirmation)
    confirm: 'relative flex max-w-60 flex-col gap-2 p-4',
    confirmIcon: 'i-clarity:warning-solid size-8 text-danger-ink',
    confirmText: 'text-center text-xs text-muted',
  },
})

/** Classes for the TreeDms's parts, merged over `treeDmsTheme` */
export type ITreeDmsUi = Partial<Record<keyof typeof treeDmsTheme.slots, string>>

/** Every part's classes, `ui` merged over the theme */
export function getTreeDmsClasses(ui?: ITreeDmsUi) {
  const theme = treeDmsTheme()

  return Object.fromEntries(
    (Object.keys(treeDmsTheme.slots) as Array<keyof ITreeDmsUi>).map(slot => [slot, theme[slot]({ class: ui?.[slot] })]),
  ) as Required<ITreeDmsUi>
}
