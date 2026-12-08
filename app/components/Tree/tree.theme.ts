// @unocss-include
import { tv } from '../../theme/tv'

/**
 * The Tree look. The `ui` prop merges over these slots: a class that conflicts with a default replaces it
 * (`:ui="{ node: 'rounded-none' }"` drops `rounded-custom`), the rest stays. A class for one node goes through the
 * `nodeClass` prop, which gets the node.
 *
 * Node state is on the node as data and ARIA attributes, which the classes read: `data-focused` (the keyboard is on
 * it), `data-hovered`, `aria-selected`, `data-selectable` (single selection), `data-multi` (checkbox selection),
 * `data-state` (`open` / `closed`, collapsible nodes only), `data-level`, `data-searched`. Indentation is `--level`
 * steps of `nodePadding`
 */
export const treeTheme = tv({
  slots: {
    // (the root: search, nodes, messages)
    base: 'relative flex flex-col overflow-auto p-1',
    search: 'flex min-w-0 gap-1',
    // (beside the search, which gives way first: the buttons keep their size)
    actions: 'flex shrink-0 items-center gap-1',
    // (the tree itself: the scroller around the nodes; `data-dragging` while a node is dragged hides the scrollbar)
    content: 'flex min-h-12 grow flex-col overflow-auto py-2.5 focus-visible:focus-ring-inset data-[dragging]:[scrollbar-width:none]',
    node: 'group/node relative mb-px ml-[calc(var(--level)*var(--treePadding))] flex w-full max-w-[calc(100%-var(--level)*var(--treePadding))] items-center gap-1 overflow-auto rounded-custom px-1 hover:bg-hover data-[focused]:bg-hover data-[hovered]:bg-hover data-[selectable]:cursor-pointer aria-selected:not-[[data-multi]]:bg-selected aria-selected:not-[[data-multi]]:text-primary-ink data-[focused]:aria-selected:not-[[data-multi]]:outline-1 data-[focused]:aria-selected:not-[[data-multi]]:-outline-offset-1 data-[focused]:aria-selected:not-[[data-multi]]:outline-dashed data-[focused]:aria-selected:not-[[data-multi]]:outline-primary-ink',
    // (the collapse button: turned down while the node is open)
    collapseBtn: 'group-data-[state=open]/node:rotate-90',
    // (the default content, the collapse button and checkbox left out)
    nodeContent: 'flex grow flex-col overflow-hidden py-1.5 leading-5',
    label: 'text-sm',
    // (the node's path, shown when a search lists matches without their parents)
    path: 'text-xs leading-tight text-muted',
    // (the dashed line down each level)
    connector: 'pointer-events-none absolute top-0 bottom-0 left-[calc(var(--level)*var(--treePadding))] -z-1 border-l border-dashed border-line',
    noData: 'absolute top-0 left-0 px-3 py-2 text-sm text-muted',
    loading: 'flex items-center justify-center p-6',
    // (the line where a dragged node lands)
    dropIndicator: 'pointer-events-none absolute top-0 right-0 left-[var(--left,12px)] z-1 h-0.5 bg-primary-ink [transform:translateY(calc(var(--translateY)*1px))]',
    dropIndicatorIcon: 'relative -left-3 size-4 rounded-custom bg-surface text-primary-ink',
    dropIndicatorArrow: 'i-tabler:arrow-back size-full',
    // (the parent a dragged node lands in)
    dropParent: 'pointer-events-none absolute top-0 right-0 left-[calc(var(--left)*1px)] z-1 h-[calc(var(--height)*1px)] rounded-custom bg-primary-ink/20 [transform:translateY(calc(var(--translateY)*1px))]',
  },
  variants: {
    placement: {
      above: { dropIndicatorIcon: '-top-[5px] rotate-180' },
      below: { dropIndicatorIcon: '-top-[9px] rotate-y-180' },
    },
  },
})

/** Classes for the Tree's parts, merged over `treeTheme` */
export type ITreeUi = Partial<Record<keyof typeof treeTheme.slots, string>>

/** Every part's classes, `ui` merged over the theme */
export function getTreeClasses(ui?: ITreeUi) {
  const theme = treeTheme()

  return Object.fromEntries(
    (Object.keys(treeTheme.slots) as Array<keyof ITreeUi>).map(slot => [slot, theme[slot]({ class: ui?.[slot] })]),
  ) as Required<ITreeUi>
}
