import { tv } from '../../theme/tv'

/**
 * The List look. The `ui` prop merges over these slots: a class that conflicts with a default replaces it
 * (`:ui="{ row: 'rounded-none' }"` drops `rounded-custom`), the rest stays.
 *
 * Row state is on the row as data attributes, which the classes read: `data-highlighted` (the keyboard or pointer
 * is on it), `data-selected`, `data-selectable`, `data-disabled`, `data-checkbox`, `data-dragging`, `data-new` and
 * `data-added`. Indentation is `--level` steps of 8 px: a row sits one step deeper than its innermost group header
 */
export const listTheme = tv({
  slots: {
    // (the root: search, rows, messages; `data-dragging` while a row is dragged)
    base: 'group/list flex max-h-full min-h-0 flex-col overflow-auto rounded-custom',
    search: 'flex flex-col gap-1 p-2',
    // (the listbox: the scroller around the rows)
    content: 'relative grow px-2 outline-none [scrollbar-color:color-mix(in_srgb,currentColor_35%,transparent)_transparent] [scrollbar-width:thin] focus-visible:focus-ring-inset group-data-[dragging]/list:[scrollbar-width:none]',
    row: 'group/row relative mb-0.5 flex w-full cursor-default items-center gap-1.5 truncate rounded-custom pr-2.5 pl-[calc(var(--level,1)*8px+6px)] text-sm text-muted transition-colors duration-100 before:pointer-events-none before:absolute before:top-1.5 before:bottom-1.5 before:left-1 before:w-[3px] before:rounded-full before:bg-transparent before:transition-colors before:content-[""] data-[highlighted]:bg-hover data-[highlighted]:text-ink data-[selectable]:not-[[data-disabled]]:cursor-pointer data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50 data-[selected=true]:not-[[data-checkbox]]:bg-selected data-[selected=true]:not-[[data-checkbox]]:font-medium data-[selected=true]:not-[[data-checkbox]]:text-primary-ink data-[selected=true]:not-[[data-checkbox]]:before:bg-primary-ink data-[new]:border data-[new]:border-dashed data-[new]:border-primary-ink/30 data-[new]:bg-primary-ink/[0.05] data-[new]:pl-2 data-[new]:text-ink data-[new]:not-last:mb-1.5 data-[new]:before:hidden data-[new]:data-[highlighted]:border-primary-ink/55 data-[new]:data-[highlighted]:bg-primary-ink/12 data-[dragging]:bg-primary-ink/15 data-[dragging]:outline-2 data-[dragging]:-outline-offset-2 data-[dragging]:outline-dashed data-[dragging]:outline-primary-ink',
    // (the default content: the label and, for a new or added item, its badge)
    rowContent: 'flex min-w-0 grow items-center gap-2 py-1.5 leading-5',
    newIcon: 'flex size-5 shrink-0 items-center justify-center rounded-md bg-primary-ink/12 text-primary-ink transition-colors duration-100 group-data-[highlighted]/row:bg-primary-ink group-data-[highlighted]/row:text-on-primary-ink',
    label: 'min-w-0 text-wrap [overflow-wrap:anywhere] group-data-[new]/row:font-medium group-data-[new]/row:text-ink',
    match: 'rounded-xs bg-primary-ink/15 font-medium text-ink',
    caption: 'ml-auto inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium leading-4 transition-colors duration-100 group-data-[new]/row:bg-primary-ink/10 group-data-[new]/row:text-primary-ink group-data-[added]/row:border group-data-[added]/row:border-line group-data-[added]/row:bg-surface-muted/80 group-data-[added]/row:text-subtle group-data-[added]/row:group-data-[selected=true]/row:border-primary-ink/25 group-data-[added]/row:group-data-[selected=true]/row:bg-primary-ink/10 group-data-[added]/row:group-data-[selected=true]/row:text-primary-ink',
    captionIcon: 'i-lucide:plus size-3 shrink-0',
    group: 'relative flex min-h-7 w-full cursor-default items-end gap-x-2 pr-1 pb-1 pl-[calc(var(--level,0)*8px+14px)] text-[11px] font-semibold uppercase tracking-wider text-subtle select-none',
    // (`data-hidden` when the row can't move, `data-placeholder` when it can't but still takes the space)
    moveHandle: 'mt-[2px] flex shrink-0 cursor-grab touch-none items-center justify-center self-start pt-2 pr-1 text-muted data-[hidden]:hidden data-[placeholder]:invisible group-data-[dragging]/row:cursor-grabbing',
    moveHandleIcon: 'i-lucide:grip-vertical size-4 cursor-move',
    checkbox: 'pointer-events-none shrink-0 self-start',
    count: 'shrink-0 px-1 text-xs whitespace-nowrap text-subtle tabular-nums',
    loading: 'flex shrink-0 items-center justify-center py-1.5',
    noData: 'px-3 pt-2 pb-4 text-xs text-muted',
    // (a failed load: in place of the rows when there are none, else below them; `data-inline` below rows)
    loadError: 'flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 pt-2 pb-4 text-xs text-danger-ink data-[inline]:pb-2',
    // (the line between rows where a dragged row lands, in a virtual list)
    dropIndicator: 'pointer-events-none absolute top-0 right-0 left-3 z-1 h-0.5 bg-primary-ink [transform:translateY(calc(var(--translateY)*1px))]',
    dropIndicatorIcon: 'relative -left-3 size-4 rounded-custom bg-surface text-primary-ink',
    dropIndicatorArrow: 'i-lucide:corner-down-left size-full',
  },
  variants: {
    dense: { true: { search: 'p-0', content: 'p-0' } },
    searchless: { true: { content: 'p-2' } },
    placement: {
      above: { dropIndicatorIcon: '-top-[5px] rotate-180' },
      below: { dropIndicatorIcon: '-top-[9px] rotate-y-180' },
    },
  },
  compoundVariants: [{ dense: true, searchless: true, class: { content: 'p-0' } }],
  defaultVariants: { dense: false, searchless: false },
})

/** Classes for the List's parts, merged over `listTheme` */
export type IListUi = Partial<Record<keyof typeof listTheme.slots, string>>
