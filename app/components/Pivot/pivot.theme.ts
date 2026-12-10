import { tv } from '../../theme/tv'

/**
 * The Pivot look. The `ui` prop merges over these slots: a class that conflicts with a default replaces it
 * (`:ui="{ valueItemCell: 'px-1' }"` drops the cell padding), the rest stays.
 *
 * State is on the elements as data attributes, which the classes read. A row (`.pivot-row-item`) and a value row
 * (`.pivot-value-item`): `data-kind` (`item` / `subtotal` / `grandTotal`), `data-odd`, `data-hovered`,
 * `data-clickable` (rows). A row label cell (`.pivot-row-item-cell`): `data-kind`, `data-collapsible`. A value cell
 * (`.pivot-value-item-cell`): `data-kind`, `data-clickable`. A column header cell (`.pivot-value-header-cell`):
 * `data-collapsible`. The loading overlay: `data-initial`
 */
export const pivotTheme = tv({
  slots: {
    // The root
    base: 'relative flex grow flex-col overflow-auto border-t border-l border-line/60',

    // Top: configuration, title, filters, export
    top: 'flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-b border-line/60 px-2 py-1.5',
    title: 'flex min-w-0 max-w-full items-center gap-2 pr-2 text-base font-semibold',
    columnFilters: 'flex items-center gap-1.5 [&:has(+.pivot-filters)]:border-r [&:has(+.pivot-filters)]:border-line/60 [&:has(+.pivot-filters)]:pr-2',
    filters: 'flex items-center gap-1.5',

    // Header: the row fields, then the column headers
    header: 'relative flex shrink-0 bg-surface-alt',
    rowHeader: 'hide-scrollbar relative flex shrink-0 overflow-auto border-b border-line/60',
    rowHeaderCell: 'flex min-h-9 min-w-10 shrink-0 items-end border-r border-line/60 px-2 text-xs leading-tight font-medium text-subtle',
    // (a row field's resize handle, and the line that follows the pointer while resizing)
    splitter: 'absolute top-0 bottom-0 z-5 w-[7px] hover:cursor-col-resize hover:border-x-2 hover:border-transparent hover:bg-primary-ink hover:bg-clip-padding',
    splitterActive: 'fixed z-(--zMax) w-[7px] cursor-col-resize border-x-2 border-transparent bg-primary-ink bg-clip-padding',
    valueHeader: 'flex min-w-0 grow overflow-hidden border-b border-line/60 pr-(--scrollbarWidth)',
    valueHeaderCell: 'flex min-h-9 min-w-10 shrink-0 items-center justify-end gap-2 border-r border-b border-line/60 px-2 py-1 text-right text-xs leading-tight font-medium text-subtle data-[collapsible]:pl-1',

    // Content: the row labels and the values, each in its own scroller
    content: 'flex grow overflow-auto',
    rowsWrapper: 'flex shrink-0 flex-col overflow-x-scroll',
    rowsScroller: 'hide-scrollbar',
    // (the cells draw the line between the row labels and the values: a scroller's own line ran on below the last row)
    valuesScroller: 'grow overflow-x-scroll!',
    rowItem: 'flex border-b border-line/60 data-[clickable]:cursor-pointer data-[clickable]:focus-visible:outline-2 data-[clickable]:focus-visible:-outline-offset-2 data-[clickable]:focus-visible:outline-primary-ink data-[clickable]:focus-visible:outline-solid data-[hovered]:bg-hover data-[kind=grandTotal]:font-semibold data-[kind=subtotal]:font-semibold',
    rowItemCell: 'flex min-w-10 shrink-0 items-center gap-2 border-r border-line/60 px-2 py-1 text-[0.8125rem] data-[collapsible]:pl-1 data-[kind=grandTotal]:font-semibold data-[kind=subtotal]:font-semibold',
    valueItem: 'flex border-b border-line/60 data-[hovered]:bg-hover data-[kind=grandTotal]:font-semibold data-[kind=subtotal]:font-semibold',
    valueItemCell: 'flex min-w-10 shrink-0 items-center justify-end border-r border-line/60 px-2 py-1 text-[0.8125rem] tabular-nums data-[clickable]:cursor-pointer data-[clickable]:focus-visible:outline-2 data-[clickable]:focus-visible:-outline-offset-2 data-[clickable]:focus-visible:outline-primary-ink data-[clickable]:focus-visible:outline-solid data-[kind=grandTotal]:font-semibold data-[kind=subtotal]:font-semibold',

    // States
    loading: 'absolute inset-0 flex items-center justify-center bg-surface/75 py-3 backdrop-blur-sm',
    empty: 'grow',
  },
})

/** Classes for the Pivot's parts, merged over `pivotTheme` */
export type IPivotUi = Partial<Record<keyof typeof pivotTheme.slots, string>>

/** Every part's classes, `ui` merged over the theme */
export function getPivotClasses(ui?: IPivotUi) {
  const theme = pivotTheme()

  return Object.fromEntries(
    (Object.keys(pivotTheme.slots) as Array<keyof IPivotUi>).map(slot => [slot, theme[slot]({ class: ui?.[slot] })]),
  ) as Required<IPivotUi>
}
