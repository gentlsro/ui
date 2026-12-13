import { tv } from '../../theme/tv'

/**
 * The DatePicker look. The `ui` prop merges over these slots: a class that conflicts with a default replaces it
 * (`:ui="{ day: 'rounded-full' }"` drops `rounded-lg`), the rest stays.
 *
 * A day's state is on the cell as data attributes (`data-today`, `data-weekend`, `data-outside`, `data-selected`,
 * `data-disabled`, `data-focused`), so the classes read them and selectors outside the component can too
 */
export const datePickerTheme = tv({
  slots: {
    base: 'flex w-[min(90vw,400px)] max-w-full flex-col overflow-auto bg-surface text-ink tabular-nums',
    main: 'flex grow flex-col overflow-hidden',
    nav: 'flex w-full items-center gap-1 px-2 pt-1',
    navBtn: 'size-8 shrink-0 p-0',
    month: 'grow capitalize',
    year: 'h-8 w-16 rounded-sm border-0 bg-transparent text-center text-[13px] text-inherit outline-none focus-visible:focus-ring-inset',
    // (the days and the month or year choices, stacked in one cell; calendar sits inside a `contents` wrapper so it carries col/row-start directly)
    body: 'grid *:col-start-1 *:row-start-1',
    calendar: 'col-start-1 row-start-1 touch-pan-y',
    weekdays: 'grid grid-cols-[repeat(var(--days),minmax(0,1fr))] gap-0.5 px-2 text-subtle',
    weekday: 'pt-1 text-center text-xs font-semibold capitalize',
    // (the months slide in and out of this cell)
    months: 'grid overflow-hidden *:col-start-1 *:row-start-1 *:min-w-0',
    grid: 'grid auto-rows-[minmax(40px,auto)] grid-cols-[repeat(var(--days),minmax(0,1fr))] gap-0.5 overflow-hidden px-2 pb-2',
    week: 'contents',
    day: [
      'group/day relative flex cursor-pointer flex-col justify-center rounded-lg font-medium outline-none select-none focus-visible:focus-ring-inset',
      'hover:not-[[data-selected],[data-disabled]]:bg-hover',
      '[&[data-weekend]:not([data-selected])]:bg-surface-alt',
      'data-[outside]:not-[[data-selected],[data-disabled]]:text-subtle',
      'data-[selected]:bg-primary data-[selected]:font-semibold data-[selected]:text-on-primary',
      'data-[disabled]:cursor-not-allowed data-[disabled]:text-faint',
    ].join(' '),
    dayNumber: 'flex items-center justify-center',
    dayNo: 'relative flex size-7 items-center justify-center rounded-full text-[0.8125rem] leading-none group-data-[today]/day:font-semibold group-data-[today]/day:outline-1 group-data-[today]/day:outline-solid group-data-[today]/day:outline-primary-ink group-data-[selected]/day:outline-on-primary',
    edge: 'absolute top-0.5 right-1 text-[9px] leading-none whitespace-nowrap text-subtle group-data-[selected]/day:text-on-primary/70',
    events: 'flex flex-1 items-center justify-center overflow-hidden px-1 py-0.5',
    eventsContainer: 'flex flex-1 flex-wrap items-center justify-center gap-px rounded-custom bg-surface/20',
    event: 'size-3 transition-transform duration-300 hover:scale-120',
    period: 'col-start-1 row-start-1 flex min-w-0 data-[view=years]:touch-pan-y data-[view=years]:px-2',
    pages: 'grid min-w-0 flex-1 overflow-hidden *:col-start-1 *:row-start-1',
    choices: 'grid min-w-0 grid-cols-3 grid-rows-4 gap-1 p-2 data-[view=years]:grid-cols-4 data-[view=years]:grid-rows-6 data-[view=years]:px-0',
    choice: 'min-w-0 p-0 capitalize transition-none aria-[pressed=true]:bg-primary aria-[pressed=true]:text-on-primary',
    pageBtn: 'size-8 shrink-0 self-center p-0',
    controls: 'flex items-center gap-2 rounded-b-custom border-t border-line-soft bg-surface px-2 py-1',
    shortcuts: 'flex min-w-0 flex-wrap items-center gap-1',
    today: 'ml-auto shrink-0',
  },
})

/** Classes for the DatePicker's parts, merged over `datePickerTheme` */
export type IDatePickerUi = Partial<Record<keyof typeof datePickerTheme.slots, string>>
