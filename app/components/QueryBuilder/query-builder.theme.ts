import { tv } from '../../theme/tv'

// The tree rails of a nested row: a vertical line on its left and a tick to the middle of its first line
const RAIL = [
  'before:absolute before:top-0 before:-left-3 before:h-full before:border-l before:border-line before:content-[""]',
  'after:absolute after:top-[19.5px] after:-left-3 after:w-3 after:border-b after:border-line after:content-[""]',
  'data-[last]:before:h-[19.5px]',
].join(' ')

// The inline builder's brackets around a nested group, in its level colour (`--bracketColor`); `::before`, because
// a Btn's `::after` is its ripple
const OPEN_BRACKET = "relative ml-2 before:absolute before:-left-2.5 before:text-2xl before:leading-none before:font-normal before:text-[var(--bracketColor)] before:content-['❲']"
const CLOSE_BRACKET = "relative before:absolute before:-right-2 before:text-2xl before:leading-none before:font-normal before:text-[var(--bracketColor)] before:content-['❳']"

/**
 * The QueryBuilder look, for the tree builder and the inline one (QueryBuilderInline, the table's top bar). The `ui`
 * prop merges over these slots: a class that conflicts with a default replaces it, the rest stays.
 *
 * Row state is on the row as data attributes, which the classes read: `data-hovered`, `data-dragged`, `data-last`
 * (the last child of its group), `data-root` (a row of the top level), `data-compact` (on a condition's inputs: the builder is
 * narrower than its `breakpoint`). The And / Or and negation toggles carry `aria-pressed`
 */
export const queryBuilderTheme = tv({
  slots: {
    // Tree builder
    base: 'relative overflow-auto rounded-custom p-1 py-2',
    columnFiltersTitle: 'px-3 pt-2 text-sm font-bold',
    separator: 'mt-2 mb-4',
    rail: RAIL,

    group: 'relative flex flex-col gap-1 rounded-lg border border-transparent pr-0 pl-2 transition-colors data-[dragged]:bg-primary/8 dark:data-[dragged]:bg-primary/20',
    // (a group below the top level: indented, with rails)
    groupNested: 'ml-5',
    groupRow: 'flex min-h-10 flex-wrap items-center gap-2',
    groupCondition: 'flex items-center gap-1',
    groupConditionOption: 'min-w-9 rounded-md border border-line font-medium text-muted hover:bg-hover aria-pressed:border-primary-ink/50 aria-pressed:bg-primary/8 aria-pressed:text-primary-ink dark:aria-pressed:border-primary dark:aria-pressed:bg-primary/35 dark:aria-pressed:text-white',
    groupNegation: 'rounded-md border border-line text-subtle aria-pressed:border-danger/50 aria-pressed:bg-danger/8 aria-pressed:text-danger-ink',
    groupControls: 'flex gap-1',
    groupControlsBtn: 'rounded-md font-medium text-muted hover:bg-hover hover:text-ink',
    groupActions: 'ml-auto flex items-center gap-1 pr-2',
    groupActionsBtn: 'rounded-md text-subtle hover:bg-hover',
    groupRemove: 'hover:bg-danger/10 hover:text-danger-ink',
    groupEmpty: 'mr-2 ml-5 flex min-h-10 items-center rounded-lg border border-dashed border-line px-3 text-sm text-subtle',

    item: 'relative flex items-center gap-2 rounded-lg',
    // (a condition drawn as its own card in the tree; not inside the inline builder's editor)
    itemCard: 'mr-2 min-h-10 border border-line bg-surface pl-2 transition-colors data-[hovered]:z-1 data-[hovered]:border-faint data-[dragged]:bg-primary/8 dark:data-[dragged]:bg-primary/20',
    itemNested: 'ml-5',
    itemContent: 'flex min-w-0 grow items-start gap-1 py-1 data-[compact]:flex-col data-[compact]:items-stretch',
    itemField: 'max-w-80',
    itemComparator: 'max-w-80',
    // (side by side: fixed widths; narrower than the breakpoint, the inputs stack)
    itemFieldWide: 'w-60 shrink-0',
    itemComparatorWide: 'w-55 shrink-0',
    itemValueWrapper: 'flex min-w-0',
    itemValue: 'min-w-60',
    itemValueCompact: 'w-full min-w-0 max-w-80',
    itemRemove: 'mt-[7px] mr-1 self-start rounded-md text-faint hover:bg-danger/10 hover:text-danger-ink',
    moveHandler: 'flex shrink-0 touch-none items-center justify-center',
    moveHandlerIcon: 'i-lucide:grip-vertical size-4 cursor-move text-faint',
    dataTypeIcon: 'inline-flex size-5 text-xs uppercase',

    dropIndicator: 'pointer-events-none fixed z-(--zMax) h-0.5 w-full rounded-full bg-primary-ink',
    dropIndicatorIcon: 'relative -left-5 size-5 rounded-custom bg-surface text-primary-ink',
    dropIndicatorArrow: 'i-lucide:corner-down-left size-full',
    // (the floating copy while dragging: a lifted card without the rails)
    dragPreview: 'bg-surface! opacity-90 shadow-lg before:hidden after:hidden',

    // Inline builder
    inline: 'flex flex-wrap items-center gap-x-1.5 gap-y-1 py-[3px]',
    inlineSeparator: 'mx-1',
    inlineAddFirst: 'min-h-8 rounded-lg border border-dashed border-line font-medium text-subtle hover:border-primary-ink/60 hover:bg-primary/5 hover:text-primary-ink',
    inlineCondition: 'self-center text-primary-ink! data-[negated]:text-danger-ink!',
    inlineConditionRoot: 'self-center rounded-md text-[0.625rem]! font-semibold tracking-wider text-subtle uppercase hover:bg-hover data-[negated]:text-danger-ink',
    inlineConditionTooltip: 'w-70 max-w-70 text-center text-xs',
    inlineConditionOption: 'aria-pressed:text-primary-ink data-[negated]:aria-pressed:text-danger-ink',
    inlineOpenBracket: OPEN_BRACKET,
    inlineCloseBracket: `${CLOSE_BRACKET} mr-2 self-center`,

    inlineItem: 'relative flex min-h-7 cursor-pointer items-center gap-1 rounded-lg border border-line bg-surface pr-0.5 pl-2 transition-colors hover:border-faint hover:bg-hover',
    inlineItemFirst: `${OPEN_BRACKET} ml-3`,
    inlineItemField: 'max-w-40 truncate text-xs font-medium text-ink',
    inlineItemComparator: 'shrink-0 text-xs text-subtle',
    // (16px line + 2px padding: an even 20px, so it shares the label's baseline)
    inlineItemValue: 'max-w-70 min-w-5 self-center truncate rounded-md bg-primary/10 px-1.5 py-[2px] text-center text-xs leading-4 font-medium text-primary-ink dark:bg-primary/40 dark:text-white',
    inlineItemRemove: 'rounded-md text-faint hover:bg-danger/10 hover:text-danger-ink',

    editor: 'flex min-w-[min(17.5rem,calc(100vw-2rem))] max-w-full flex-col gap-2 p-3',
    editorHeader: 'flex items-center justify-between gap-4 text-xs font-medium text-subtle',
    editorHint: 'flex items-center gap-1 font-normal',
    editorKbd: 'inline-flex h-4.5 items-center rounded-sm border border-line bg-surface-alt px-1 font-sans text-[10px] leading-none',

    // Inputs
    booleanInput: 'flex flex-wrap items-center gap-1 p-[3px]',
    booleanYes: 'grow rounded-custom border border-line bg-surface font-medium text-muted shadow-control hover:bg-hover hover:text-positive-ink aria-pressed:border-positive-ink/50 aria-pressed:bg-positive/12 aria-pressed:text-positive-ink dark:aria-pressed:border-positive dark:aria-pressed:bg-positive/25 dark:aria-pressed:text-positive-ink',
    booleanNo: 'grow rounded-custom border border-line bg-surface font-medium text-muted shadow-control hover:bg-hover hover:text-danger-ink aria-pressed:border-danger/50 aria-pressed:bg-danger/12 aria-pressed:text-danger-ink dark:aria-pressed:border-danger dark:aria-pressed:bg-danger/25 dark:aria-pressed:text-danger-ink',
    booleanRemove: 'shrink-0',
    timeAgoActions: 'flex gap-1',
    timeAgoMenu: 'w-40',
    timeAgoUnit: 'w-16 shrink text-subtle',
    timeAgoExact: 'text-subtle aria-pressed:bg-primary! aria-pressed:text-on-primary',
  },
  variants: {
    // The drop indicator's arrow: above or below its target row
    placement: {
      above: { dropIndicatorIcon: '-top-[7px] rotate-180' },
      below: { dropIndicatorIcon: '-top-3 rotate-y-180' },
    },
  },
})

/** Classes for the QueryBuilder's parts, merged over `queryBuilderTheme` */
export type IQueryBuilderUi = Partial<Record<keyof typeof queryBuilderTheme.slots, string>>

/** Every part's classes, `ui` merged over the theme */
export function getQueryBuilderClasses(ui?: IQueryBuilderUi) {
  const theme = queryBuilderTheme()

  return Object.fromEntries(
    (Object.keys(queryBuilderTheme.slots) as Array<keyof IQueryBuilderUi>)
      .map(slot => [slot, theme[slot]({ class: ui?.[slot] })]),
  ) as Required<IQueryBuilderUi>
}
