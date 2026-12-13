import { tv } from '../../theme/tv'

/**
 * The TreeDms look: its own parts on top of the Tree's (pass those through `treeProps.ui`). The `ui` prop merges over
 * these slots: a class that conflicts with a default replaces it, the rest stays
 */
export const treeDmsTheme = tv({
  slots: {
    // (the search area: the header, search and the `search-below` slot)
    searchArea: 'flex flex-col gap-1.5',
    // (the bar above the search with the label and the actions)
    header: 'flex items-center gap-2 rounded-custom border border-line-soft bg-surface-alt py-1 pr-1.5 pl-2.5 text-ink',
    label: 'min-w-0 flex-1 truncate text-xs! font-semibold tracking-tight text-ink',
    actions: 'ml-auto flex shrink-0 items-center gap-0.5!',
    // (a file or folder node's content)
    item: 'flex items-center gap-x-2 gap-y-0.5',
    icon: 'size-5 shrink-0',
    // (the name, edited in place)
    // (named or renamed in place, it shows as a text box with its placeholder: empty, it would be a blank gap)
    name: [
      'relative overflow-hidden rounded-custom px-1 text-sm outline-none [&[contenteditable="true"]]:cursor-text',
      'data-editing:h-7 data-editing:min-w-0 data-editing:flex-1 data-editing:rounded-sm data-editing:bg-surface data-editing:px-2 data-editing:leading-7 data-editing:whitespace-nowrap data-editing:text-ink',
      'data-editing:outline-1 data-editing:-outline-offset-1 data-editing:outline-primary-ink data-editing:outline-solid',
      'data-editing:empty:before:pointer-events-none data-editing:empty:before:text-faint',
      'data-editing:empty:before:content-[attr(aria-placeholder)]',
    ].join(' '),
    // (cancels creating a new item)
    cancelBtn: 'mr-1 shrink-0 text-subtle hover:text-ink',
    cancelBtnLabel: '',
    // (the context menu's delete confirmation)
    confirm: 'relative flex max-w-60 flex-col gap-2 p-4',
    confirmIcon: 'i-material-symbols:warning-rounded size-8 text-danger-ink',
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
