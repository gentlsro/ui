import { tv } from '../../theme/tv'

/**
 * The Table look. The `ui` prop merges over these slots: a class that conflicts with a default replaces it
 * (`:ui="{ cell: 'px-0' }"` drops the cell padding), the rest stays. A class for one row goes through the `rowClass`
 * prop, which gets the row; a class for the cells of one column through the column's `cellClass` / `headerClass` /
 * `totalsCellClass`.
 *
 * State is on the elements as data attributes, which the classes read. The root: `data-separator`, `data-bordered`,
 * `data-scroll-left` / `data-scroll-right` (columns are hidden on that side). A row (`.tr`): `data-view` (`row` /
 * `card`), `data-selected`, `data-selectable`, `data-clickable`, `data-editable`, `data-even`, `data-row-link`. A
 * cell (`.td`): `data-numeric`, `data-editable`, `data-editing`, `data-cell-selected`, `data-frozen`,
 * `data-frozen-edge`. An open row has `data-expanded`; its detail row `data-kind="detail"` and `data-detail-key`. A header cell (`.th`): `data-numeric`, `data-helper`, `data-last`, `data-frozen`,
 * `data-frozen-edge`
 */
export const tableTheme = tv({
  slots: {
    // The root (the table is the container of its `@…:` classes)
    base: '@container relative flex grow flex-col overflow-auto bg-surface',

    // Top: search, conditions, chips, export
    top: 'flex items-start gap-1 px-3 py-2',
    topLeft: 'order-10 flex min-h-9.5 shrink-0 items-center',
    // (search and the inline conditions share one row, chips wrap below; the search stays on the first line when the conditions wrap to more lines)
    topCenter: 'order-20 flex min-h-9.5 min-w-0 grow flex-wrap items-start gap-x-2 gap-y-1 *:min-w-0 [&>.scroller-vertical]:grow [&>.scroller-vertical]:basis-48 [&>.table-filter-chips]:basis-full',
    quickFilter: 'mt-[5px] h-7 max-w-full gap-1 rounded-md border border-dashed border-line px-2 text-xs pointer-coarse:mt-[3px] pointer-coarse:h-8 font-medium text-ink hover:bg-hover data-[state=active]:pr-6 pointer-coarse:data-[state=active]:pr-8 data-[state=active]:border-solid data-[state=active]:border-primary/40 data-[state=active]:bg-primary/10 data-[state=active]:text-primary-ink',
    quickClear: 'absolute top-[7px] right-px size-6 rounded-md pointer-coarse:top-[3px] pointer-coarse:size-8 text-primary-ink hover:bg-primary/15',
    quickPreset: 'min-h-6.5 rounded-md px-2 pointer-coarse:min-h-8 border border-line-soft bg-surface-alt text-xs text-ink hover:bg-primary/10 hover:text-primary-ink aria-pressed:border-primary/40 aria-pressed:bg-primary/10 aria-pressed:text-primary-ink',
    quickRange: 'flex flex-col gap-2 p-2.5 pointer-coarse:gap-3',
    quickRangeChart: 'mx-2 flex h-10 items-end gap-[2px]',
    quickRangeBar: 'w-full rounded-t-xs bg-primary-ink/75',
    quickFilterCount: 'max-w-52 truncate border-l border-primary/25 pl-1.5 text-xs font-medium tabular-nums',
    topRemoveFilters: 'order-30 mt-[3px] shrink-0',
    topExport: 'order-40 mt-[3px] shrink-0',
    topAppend: 'order-50 mt-[3px] flex min-h-8 shrink-0 items-center gap-1',

    // Toolbar: selection, sorting, autofit, columns, layouts
    toolbar: 'flex items-center gap-2 px-3 pb-1',
    toolbarMain: 'flex grow items-center gap-2 overflow-auto',
    toolbarActions: 'flex items-center @2xl:gap-2',
    // (the toolbar's buttons: never wrapping, the sorting chips scroll instead)
    toolbarBtn: 'shrink-0 rounded-lg font-medium whitespace-nowrap text-muted hover:bg-hover hover:text-ink',
    sortingLabel: 'shrink-0 pr-1 text-xs font-medium text-subtle',
    sorting: 'flex items-center gap-1',
    // The grouping levels' chips (as the sorting chips), joined by a chevron
    grouping: 'flex items-center gap-1',
    groupingSeparator: 'flex shrink-0 items-center text-faint',
    sortingChip: 'group/chip relative flex h-5 cursor-pointer items-center gap-1 rounded-md bg-primary/10 px-2 text-xs font-medium text-primary-ink dark:bg-primary/40 dark:text-white [@media(hover:hover)]:hover:z-1 [@media(hover:hover)]:hover:outline-1 [@media(hover:hover)]:hover:outline-offset-1 [@media(hover:hover)]:hover:outline-danger [@media(hover:hover)]:hover:outline-solid',
    sortingRemove: 'absolute -top-1.25 -right-2 hidden size-4 items-center justify-center rounded-md bg-danger text-white [@media(hover:hover)]:group-hover/chip:flex',

    // The header, rows and totals (`role="grid"` in the row view)
    grid: 'relative flex min-h-0 grow flex-col',

    // Header
    header: 'relative shrink-0',
    // (the header's row inside its scroller)
    headerRow: 'flex shrink-0 grow',
    headerCell: 'group/th flex min-h-9 w-(--colWidth) shrink-0 items-center gap-1 border-line-soft bg-surface-alt pr-1 pl-2 text-subtle transition-colors not-data-[helper]:hover:bg-hover not-data-[helper]:has-[.filter-btn[data-open]]:bg-hover data-[numeric]:flex-row-reverse data-[numeric]:pr-2 data-[numeric]:pl-1',
    headerCellInner: 'line-clamp-2 grow text-xs leading-tight font-medium in-data-[numeric]:text-right',
    headerActions: 'relative flex items-center',
    rowActionsHeader: 'border-line-soft bg-surface-alt px-1',
    splitter: 'absolute top-0 bottom-0 z-5 w-[7px] hover:cursor-col-resize hover:border-x-2 hover:border-transparent hover:bg-primary-ink hover:bg-clip-padding data-[last]:w-1 data-[last]:border-r-0',
    splitterActive: 'fixed z-(--zMax) w-[7px] cursor-col-resize border-x-2 border-transparent bg-primary-ink bg-clip-padding',

    // Rows
    content: 'min-h-0 grow',
    row: 'relative flex bg-surface hover:bg-hover data-[clickable]:hover:cursor-pointer data-[expanded]:bg-surface-alt data-[selected]:bg-selected',
    // (card view: a row is a card, `split` lays the cards of one virtual row out side by side)
    split: 'grid w-full grid-cols-[repeat(var(--cols),1fr)] data-[detail]:items-start',
    rowCard: 'relative m-1.5 flex flex-col gap-y-1 overflow-auto rounded-lg bg-surface p-3 shadow-control outline-1 outline-line-soft outline-solid data-[clickable]:cursor-pointer data-[selectable]:cursor-pointer data-[selected]:bg-selected data-[selected]:outline-2 data-[selected]:outline-primary-ink',
    // (a class for every other row; empty by default)
    alternateRow: '',
    rowActions: 'flex flex-wrap items-center justify-end gap-2 border-line/60 bg-inherit px-1',
    rowLink: '',

    // Cells
    cell: 'relative flex w-(--colWidth) shrink-0 items-center overflow-hidden border-line/60 px-2 in-data-[expanded]:border-b-transparent data-[cell-selected]:outline-2 data-[cell-selected]:-outline-offset-2 data-[cell-selected]:outline-primary-ink data-[cell-selected]:outline-solid data-[numeric]:justify-end data-[numeric]:tabular-nums',
    cellInner: 'truncate py-1 text-[0.8125rem]',
    link: 'truncate text-[0.8125rem] underline decoration-line underline-offset-3 hover:decoration-current',
    cardCell: 'group/cell relative grid min-h-6 w-full grid-cols-[80px_3fr] items-start rounded-custom',
    cardLabel: 'relative min-h-6 truncate pt-1 text-right text-xs text-subtle group-data-[card-editing]/split:in-data-[editable]:text-ink',
    cardValue: 'flex items-center gap-1 self-center overflow-auto px-2 leading-tight',
    cardEditBtn: 'absolute! top-1/2 right-0 hidden -translate-y-1/2 bg-surface group-hover/cell:flex',
    cardCancelBtn: 'absolute! top-1/2 right-0 hidden -translate-y-1/2 bg-surface group-data-[editing]/cell:flex',
    cardSaveBtn: 'bg-surface',
    // (the edit / copy buttons overlay the value on hover instead of reserving space, which would squeeze narrow
    // columns; numbers sit on the right, so the buttons move to the left)
    cellEditBtn: 'absolute top-1/2 right-1 hidden -translate-y-1/2 rounded-md bg-surface text-subtle shadow-sm group-hover/cell:flex group-focus-within/cell:flex in-data-[numeric]:right-auto in-data-[numeric]:left-1',
    copyBtn: 'absolute top-1/2 right-1 hidden -translate-y-1/2 rounded-md bg-surface shadow-sm group-hover/cell:flex in-data-[numeric]:right-auto in-data-[numeric]:left-1',

    // Row detail (as gentl-solid). The toggle in the `_expandable` column turns its chevron down while open (the icon's `rotate-*`); the header's
    // button opens or closes every loaded row's detail. The detail row follows its row in the same virtual line
    detailToggle: 'flex size-6 items-center justify-center rounded-md text-faint hover:bg-hover hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-ink focus-visible:outline-solid aria-expanded:text-ink [&>.icon]:transition-[rotate] [&>.icon]:duration-120 motion-reduce:[&>.icon]:transition-none',
    detailToggleHeader: 'flex size-6 items-center justify-center rounded-md text-faint hover:bg-hover hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-ink focus-visible:outline-solid',
    detailRow: 'flex basis-full',
    // (as wide as the visible body and fixed while the columns scroll; `data-width="content"` scrolls with them)
    detailCell: 'sticky left-0 flex w-(--table-viewport-width,100%) basis-full border-b border-line/60 bg-surface-alt data-[width=content]:static data-[width=content]:w-full',
    // (the rule under the toggle leads down to the panel; `--table-detail-inset` lines it up with the first data column)
    detail: 'relative min-w-0 grow pt-0.5 pr-3 pb-3 pl-(--table-detail-inset,8px) before:absolute before:top-0 before:bottom-3.5 before:left-(--table-detail-rule) before:w-px before:bg-line before:content-[""] data-[no-rule]:before:hidden',
    detailPanel: 'rounded-lg bg-surface p-3 text-[0.8125rem] outline-1 outline-line/60 outline-solid dark:bg-darker',
    detailSkeleton: 'flex flex-col gap-2',
    detailError: 'flex items-center gap-2 text-xs text-danger-ink',
    // (card view: the toggle in the card's corner, the panel under the fields)
    cardDetailToggle: 'absolute top-1.5 right-1.5 z-4 flex size-6 items-center justify-center rounded-md text-faint hover:bg-hover hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-ink focus-visible:outline-solid aria-expanded:text-ink [&>.icon]:transition-[rotate] [&>.icon]:duration-120 motion-reduce:[&>.icon]:transition-none',
    cardDetail: 'mt-1.5 border-t border-line/60 pt-2',

    // Grouping (as gentl-solid). A group row keeps the row's cell grid on `line-soft`: one label cell from the first
    // data column up to the first aggregated one, then the aggregates. Data rows are never indented
    groupRow: 'flex bg-line-soft text-[0.8125rem] dark:bg-line-soft',
    groupLabel: 'flex shrink-0 cursor-pointer items-center overflow-hidden border-b border-line/60 bg-inherit w-(--colWidth) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-ink focus-visible:outline-solid',
    groupLabelInner: 'sticky left-(--table-group-label-left,0px) flex min-w-0 items-center gap-1 bg-inherit py-0.5 pr-2 pl-[calc(8px+var(--level,0)*var(--table-group-indent,16px))] leading-5',
    groupToggle: 'flex size-6 shrink-0 items-center justify-center rounded-md text-faint hover:bg-hover hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-ink focus-visible:outline-solid aria-[expanded=false]:text-ink [&>.icon]:transition-[rotate] [&>.icon]:duration-120 motion-reduce:[&>.icon]:transition-none',
    groupName: 'truncate font-semibold',
    groupCount: 'whitespace-nowrap text-muted tabular-nums',
    groupCell: 'flex w-(--colWidth) shrink-0 items-center overflow-hidden border-b border-line/60 px-2 data-[frozen]:bg-inherit data-[numeric]:justify-end',
    groupAggregate: 'justify-end font-semibold text-muted tabular-nums group-data-[collapsed]/group:text-ink',
    groupAggregateCaption: 'mr-1.5 text-xs font-normal text-muted',
    groupMore: 'sticky left-0 flex w-(--table-viewport-width,100%) min-h-9 items-center gap-2 border-b border-line/60 py-1 pr-2 pl-[calc(8px+var(--level,0)*var(--table-group-indent,16px)+28px)] text-[0.8125rem] text-muted',
    // (card view: a heading line above the group's cards)
    cardGroup: 'mx-1.5 w-[calc(100%-0.75rem)] mt-1.5 flex min-h-9 items-center gap-1.5 border-b border-line/60 pr-2 pl-[calc(var(--level,0)*16px)] text-[0.8125rem] data-[level="1"]:mt-2.5',

    // Totals
    totals: 'shrink-0',
    // (the totals' row inside its scroller)
    totalsRow: 'flex shrink-0 grow',
    totalsCell: 'flex w-(--colWidth) shrink-0 border-t border-line/60 bg-surface p-2 text-[0.8125rem] font-semibold data-[numeric]:justify-end data-[numeric]:tabular-nums data-[label]:justify-start dark:bg-darker',
    totalsInner: 'flex items-center gap-2',
    totalsLabel: 'font-medium text-subtle',

    // Bottom
    bottom: 'relative grid min-h-10 grid-cols-[1fr_auto_1fr] items-center gap-2 border-t border-line/60 px-3 text-xs text-subtle',
    bottomLeft: 'flex min-w-0 items-center',
    bottomCenter: 'relative flex items-center justify-center',
    bottomRight: 'flex min-w-0 items-center justify-end gap-2',
    bottomLimit: 'flex h-6 cursor-default items-center gap-1.5 rounded-full bg-warning/10 px-2.5 font-medium whitespace-nowrap text-warning-ink',
    bottomLimitTooltip: 'w-120 max-w-120 text-center text-[0.8125rem] text-subtle',
    bottomLoading: 'flex items-center justify-center',
    // (over the pagination or the limit notice: swallows their clicks while loading)
    bottomLoadingOverlay: 'absolute inset-0 z-1 cursor-wait rounded-lg bg-surface/75 backdrop-blur-[1px]',
    totalRows: 'text-[0.8125rem] text-subtle lowercase',
    totalRowsValue: 'font-semibold',

    // States
    empty: 'flex grow flex-col items-center justify-center gap-2 py-10',
    emptyIcon: 'flex size-10 items-center justify-center rounded-full bg-hover text-faint',
    emptyLabel: 'text-sm text-subtle',
    loading: 'absolute inset-0 flex items-center justify-center bg-surface/70 backdrop-blur-sm',
    // (later loads: a slim bar over the top edge, the rows stay usable)
    progress: 'pointer-events-none absolute inset-x-0 top-0 z-20 h-0.5 bg-linear-to-r from-primary-ink/40 via-primary-ink to-primary-ink',
    skeleton: 'min-h-0 grow overflow-hidden',
    // (rows are not interactive while loading)
    skeletonRow: 'relative flex h-9 bg-surface dark:bg-darker',
    skeletonBar: 'h-3 max-w-60 rounded-full',
  },
  variants: {
    // The lines between rows and columns (`separator` prop); card view has none
    separator: {
      none: {},
      horizontal: { cell: 'border-b', headerCell: 'border-b', rowActions: 'border-b', rowActionsHeader: 'border-b' },
      vertical: { cell: 'border-r', headerCell: 'border-r data-[last]:border-r-0', rowActions: 'border-r', rowActionsHeader: 'border-r' },
      cell: {
        cell: 'border-r border-b',
        headerCell: 'border-r border-b data-[last]:border-r-0',
        rowActions: 'border-r border-b',
        rowActionsHeader: 'border-r border-b',
      },
    },
  },
  defaultVariants: { separator: 'horizontal' },
})

/** Classes for the Table's parts, merged over `tableTheme` */
export type ITableUi = Partial<Record<keyof typeof tableTheme.slots, string>>

/** The table's line style between rows and columns */
export type ITableSeparator = keyof typeof tableTheme.variants.separator

/** Every part's classes, `ui` merged over the theme, for one separator style */
export function getTableClasses(ui?: ITableUi, separator: ITableSeparator = 'horizontal') {
  const theme = tableTheme({ separator })

  return Object.fromEntries(
    (Object.keys(tableTheme.slots) as Array<keyof ITableUi>).map(slot => [slot, theme[slot]({ class: ui?.[slot] })]),
  ) as Required<ITableUi>
}
