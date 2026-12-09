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
    base: 'group/list flex min-h-0 flex-col overflow-auto rounded-custom',
    search: 'flex flex-col gap-1 p-2',
    // (the listbox: the scroller around the rows)
    content: 'relative grow px-2 outline-none [scrollbar-color:color-mix(in_srgb,currentColor_35%,transparent)_transparent] [scrollbar-width:thin] focus-visible:focus-ring-inset group-data-[dragging]/list:[scrollbar-width:none]',
    row: 'group/row mb-px flex w-full cursor-default items-center gap-1 truncate rounded-custom pr-2 pl-[calc(var(--level,1)*8px)] text-sm data-[highlighted]:bg-hover data-[selectable]:not-[[data-disabled]]:cursor-pointer data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50 data-[selected=true]:not-[[data-checkbox]]:bg-selected data-[selected=true]:not-[[data-checkbox]]:text-primary-ink data-[highlighted]:data-[selected=true]:not-[[data-checkbox]]:outline-1 data-[highlighted]:data-[selected=true]:not-[[data-checkbox]]:-outline-offset-1 data-[highlighted]:data-[selected=true]:not-[[data-checkbox]]:outline-dashed data-[highlighted]:data-[selected=true]:not-[[data-checkbox]]:outline-primary-ink data-[dragging]:bg-primary-ink/15 data-[dragging]:outline-2 data-[dragging]:-outline-offset-2 data-[dragging]:outline-dashed data-[dragging]:outline-primary-ink',
    // (the default content: the label and, for a new or added item, its caption)
    rowContent: 'flex grow flex-col gap-1 overflow-auto py-1.5 leading-5',
    label: 'text-wrap [overflow-wrap:anywhere]',
    caption: 'flex items-center gap-1 text-xs text-muted',
    captionIcon: 'size-4 leading-none',
    group: 'relative flex min-h-8 w-full cursor-default items-end gap-x-2 pr-1 pb-0.5 pl-[calc(var(--level,0)*8px)] text-sm text-subtle capitalize select-none',
    // (`data-hidden` when the row can't move, `data-placeholder` when it can't but still takes the space)
    moveHandle: 'mt-[2px] flex shrink-0 cursor-grab touch-none items-center justify-center self-start pt-2 pr-1 text-muted data-[hidden]:hidden data-[placeholder]:invisible group-data-[dragging]/row:cursor-grabbing',
    moveHandleIcon: 'i-akar-icons:drag-vertical size-4 cursor-move',
    checkbox: 'pointer-events-none shrink-0 self-start',
    loading: 'flex items-center justify-center py-3',
    noData: 'px-3 pt-2 pb-4 text-xs text-muted',
    // (the line between rows where a dragged row lands, in a virtual list)
    dropIndicator: 'pointer-events-none absolute top-0 right-0 left-3 z-1 h-0.5 bg-primary-ink [transform:translateY(calc(var(--translateY)*1px))]',
    dropIndicatorIcon: 'relative -left-3 size-4 rounded-custom bg-surface text-primary-ink',
    dropIndicatorArrow: 'i-tabler:arrow-back size-full',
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
