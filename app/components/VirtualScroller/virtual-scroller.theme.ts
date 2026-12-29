import { tv } from '../../theme/tv'

/**
 * The VirtualScroller look (and VirtualScrollerVertical's, which has the same parts). The `ui` prop merges over these
 * slots: a class that conflicts with a default replaces it, the rest stays.
 *
 * State is on the elements as data attributes: the root has `data-virtual` once it virtualizes (more rows than
 * `threshold`, after mount); a row has `data-sticky` (one of `stickyIndices`), `data-sticky-active` (a sticky row
 * pinned now, one per `stickyLevel`) and `data-stuck` (pinned away from its own position). Rows are placed by the scroller's own CSS from
 * `--translateY`, so the classes here are the look only
 */
export const virtualScrollerTheme = tv({
  slots: {
    // (the scroll viewport)
    base: 'relative overflow-auto outline-none',
    // (sized to every row, so the scrollbar matches the data)
    content: 'relative h-full',
    row: 'flex w-full',
  },
})

/** Classes for the VirtualScroller's parts, merged over `virtualScrollerTheme` */
export type IVirtualScrollerUi = Partial<Record<keyof typeof virtualScrollerTheme.slots, string>>

/** Resolves every part's classes once, `ui` merged over the theme */
export function getVirtualScrollerClasses(ui?: IVirtualScrollerUi) {
  const theme = virtualScrollerTheme()

  return {
    base: theme.base({ class: ui?.base }),
    content: theme.content({ class: ui?.content }),
    row: theme.row({ class: ui?.row }),
  }
}
