import { controlColors } from '../../theme/control'
import { tv } from '../../theme/tv'

/**
 * The EventCalendar look. The `ui` prop merges over these slots: a class that conflicts with a default replaces it
 * (`:ui="{ body: 'max-h-none' }"` drops the default height), the rest stays.
 *
 * State is on the parts as data attributes (`data-today` on a day and its header, `data-outside` on a month day of
 * another month, `data-dragging` / `data-resizing` /
 * `data-drawing` / `data-disabled` / `data-variant` on an event), so the classes read them and selectors outside the
 * component can too. An event's colour is `--control`, from the Checkbox presets (`app/theme/control.ts`)
 */
export const eventCalendarTheme = tv({
  slots: {
    base: 'flex w-full min-w-0 flex-col overflow-hidden rounded-custom border border-line bg-surface text-ink tabular-nums',
    header: 'flex items-center gap-2 border-b border-line px-3 py-2',
    title: 'grow truncate text-sm font-semibold capitalize',
    nav: 'flex shrink-0 items-center gap-1',
    navBtn: 'size-8 shrink-0 p-0',
    views: 'shrink-0',
    // (the scroller: the day headers stick to its top, the hour labels to its start)
    body: 'relative max-h-[600px] overflow-auto overscroll-contain',
    // (the hour views: the day headers and the all-day lane stick together above the hours)
    head: 'sticky top-0 z-20 grid min-w-fit grid-cols-[3.5rem_repeat(var(--days),minmax(7rem,1fr))] bg-surface',
    // (fills a body taller than its hours: they stretch from `--hour-height` up)
    grid: 'grid min-w-fit shrink-0 grow grid-cols-[3.5rem_repeat(var(--days),minmax(7rem,1fr))]',
    corner: 'sticky left-0 z-30 border-b border-line bg-surface',
    dayHeader: [
      'flex items-baseline gap-1.5 border-b border-l border-line bg-surface px-2 py-2 text-xs',
      'font-semibold tracking-wide text-subtle uppercase data-[today]:text-primary-ink',
      'data-[group-start]:border-l-2 data-[group-start]:border-l-subtle/60 data-[blocked]:opacity-40',
    ].join(' '),
    // (over the resources of one group)
    groupHeader: 'flex min-w-0 items-center gap-2 border-l border-line bg-surface px-2 pt-2 text-xs data-[group-start]:border-l-2 data-[group-start]:border-l-subtle/60',
    dayHeaderName: '',
    dayHeaderNumber: 'text-sm text-ink',
    allDayLabel: 'sticky left-0 z-30 flex items-center justify-end border-b border-line bg-surface pr-1.5 text-[10.5px] leading-none tracking-tight whitespace-nowrap text-subtle',
    // (one track over every shown day; bars sit in lanes, `--lanes` tall)
    allDay: 'relative col-span-full col-start-2 min-h-7 border-b border-l border-line select-none data-[editable]:cursor-crosshair',
    times: 'sticky left-0 z-10 flex flex-col bg-surface',
    time: 'relative min-h-(--hour-height) grow basis-0 pr-2 text-right font-mono text-[11px] leading-none text-subtle *:-translate-y-1/2 first:*:translate-y-1',
    // (a track: the whole visible range, from the first to the last hour; the hour lines are its background)
    day: [
      'relative min-h-[calc(var(--hours)*var(--hour-height))] touch-pan-x touch-pan-y border-l border-line select-none',
      'bg-[linear-gradient(to_bottom,var(--color-line-soft)_1px,transparent_1px)] bg-size-[100%_calc(100%/var(--hours))]',
      'data-[today]:bg-primary-ink/[0.03] data-[editable]:cursor-crosshair',
      'transition-opacity data-[group-start]:border-l-2 data-[group-start]:border-l-subtle/60 data-[blocked]:opacity-40',
    ].join(' '),
    // (over the events, which fade with it; a dragged one lies above)
    past: 'pointer-events-none absolute inset-x-0 top-0 z-[2] bg-surface-alt/60',
    // (under the events: a booking made before the closure still shows)
    closure: [
      'pointer-events-none absolute inset-x-0 overflow-hidden px-2 py-1 text-[11px] leading-4 text-subtle',
      'bg-[repeating-linear-gradient(135deg,color-mix(in_srgb,var(--color-ink)_9%,transparent)_0_1px,transparent_1px_7px)] bg-surface-alt',
    ].join(' '),
    closureLabel: 'line-clamp-2 rounded-sm bg-surface-alt',
    // Horizontal hours share a fluid middle column. The two outside columns size to their slots.
    dayRows: 'grid grid-cols-[auto_minmax(0,1fr)_auto]',
    dayStart: 'col-start-1 flex items-center gap-1.5 border-b border-line px-2 text-xs font-medium whitespace-nowrap data-[today]:text-primary-ink',
    dayEnd: 'flex items-center justify-end border-b border-line text-xs font-medium whitespace-nowrap not-empty:px-2',
    hourScale: 'sticky top-0 z-20 col-start-2 h-8 border-b border-line bg-surface',
    hourTick: 'absolute top-1/2 -translate-x-1/2 -translate-y-1/2 font-mono text-[11px] leading-none whitespace-nowrap text-subtle first:translate-x-0 last:-translate-x-full',
    dayTrack: [
      'relative h-12 min-w-0 border-b border-line select-none data-[today]:bg-primary-ink/[0.03] data-[editable]:cursor-crosshair',
      'bg-[linear-gradient(to_right,var(--color-line-soft)_1px,transparent_1px)] bg-size-[calc(100%/var(--hours))_100%]',
    ].join(' '),
    // (each event sits in its lane; the inner padding keeps lanes and stacked events apart)
    eventWrap: 'group/span z-[1] p-px data-[dragging]:z-10 data-[resizing]:z-10 data-[drawing]:z-10',
    // (stands for the events of an hour that has too many of them for the day's width)
    crowdedHour: 'absolute inset-x-0 z-[1] p-px',
    // (a bar over days, in the all-day lane and the month; its height and top come from its lane)
    barWrap: 'group/span z-[1] px-0.5 data-[dragging]:z-10 data-[resizing]:z-10 data-[drawing]:z-10',
    event: [
      'group/event relative flex size-full cursor-pointer flex-col overflow-hidden rounded-md px-2 pt-1 text-left @max-[4rem]/hour-event:px-0',
      'text-xs outline-none transition-[box-shadow,opacity,transform] duration-150 ease-out focus-visible:focus-ring',
      // (while dragged it follows the pointer with no easing, then settles into its ghost when dropped)
      'group-data-[dragging]/span:cursor-grabbing group-data-[dragging]/span:opacity-95 group-data-[dragging]/span:shadow-consistent-lg',
      'group-data-[dragging]/span:transition-none group-data-[resizing]/span:transition-none',
      'group-data-[resizing]/span:shadow-consistent-md group-data-[drawing]/span:opacity-80',
      // (a finger scrolls from an event too, and picks it up once it rests on it)
      'touch-pan-x touch-pan-y data-[held]:scale-[1.03] data-[held]:shadow-consistent-lg data-[disabled]:cursor-default',
      'data-[compact]:pt-0',
    ].join(' '),
    // (what the event shows, the #event slot or the title and time; it fills the event and fades out over its bottom padding, so
    // only content taller than the event dims and looks cut on purpose. Too short for two lines: one row, centred while it fits,
    // its top line kept when it doesn't, and no fade, which would only dim that line)
    eventContent: [
      'flex min-h-0 min-w-0 grow flex-col overflow-hidden pb-1 group-data-[compact]/event:pb-0',
      '[mask-image:linear-gradient(to_bottom,#000_calc(100%_-_10px),transparent)]',
      'group-data-[compact]/event:flex-row group-data-[compact]/event:items-center-safe group-data-[compact]/event:gap-1.5 group-data-[compact]/event:[mask-image:none]',
    ].join(' '),
    // (the dragged event's place on the grid; hidden until a drag)
    ghost: [
      'pointer-events-none absolute hidden rounded-md border-2 border-dashed border-(--control)',
      'bg-[color-mix(in_srgb,var(--control)_10%,transparent)]',
      'group-data-[dragging]/span:block group-data-[resizing]/span:block',
    ].join(' '),
    eventTitle: 'min-w-0 shrink-0 truncate leading-4 font-medium @max-[4rem]/hour-event:hidden @min-[4rem]/hour-event:shrink',
    eventTime: 'truncate font-mono text-[11px] leading-4 opacity-75 @max-[10rem]/hour-event:hidden',
    // (the bottom strip that pulls the end; the top one pulls the start)
    edge: 'absolute inset-x-0 z-[2] h-1.5 cursor-ns-resize',
    // (the end and start strips of a bar, or of a timeline event)
    edgeX: 'absolute inset-y-0 z-[2] w-1.5 cursor-ew-resize @max-[1.25rem]/hour-event:hidden',
    now: 'pointer-events-none absolute inset-x-0 z-[5] h-0.5 -translate-y-1/2 bg-danger before:absolute before:top-1/2 before:-left-1 before:size-2 before:-translate-y-1/2 before:rounded-full before:bg-danger data-[joined]:before:hidden',
    // (the time itself, at the start of a line across every column)
    nowLabel: 'absolute right-1 z-[1] -translate-y-1/2 rounded-sm bg-danger px-1 py-0.5 font-mono text-[11px] leading-none text-white',
    nowX: 'pointer-events-none absolute inset-y-0 z-[5] w-0.5 -translate-x-1/2 bg-danger',
    // Month
    month: 'flex min-h-full min-w-[42rem] flex-col',
    monthWeekdays: 'sticky top-0 z-20 grid grid-cols-[repeat(var(--days),minmax(0,1fr))] border-b border-line bg-surface',
    monthWeekday: 'px-2 py-1.5 text-xs font-semibold tracking-wide text-subtle uppercase',
    monthWeek: 'relative grid shrink-0 grow basis-0 grid-cols-[repeat(var(--days),minmax(0,1fr))] border-b border-line last:border-b-0',
    monthDay: [
      'flex flex-col items-start border-l border-line px-1 pt-1 first:border-l-0',
      'data-[outside]:bg-surface-alt data-[outside]:text-subtle',
    ].join(' '),
    monthDayNumber: [
      'flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs font-medium outline-none',
      'hover:bg-hover focus-visible:focus-ring data-[today]:bg-primary data-[today]:text-on-primary',
    ].join(' '),
    // (the week's track, under the day numbers; bars sit in lanes from its top)
    monthTrack: 'absolute inset-x-0 top-8 bottom-0 select-none data-[editable]:cursor-crosshair',
    monthMore: 'absolute bottom-0.5 z-[2] truncate rounded-sm px-1 text-left text-[11px] font-medium text-subtle outline-none hover:bg-hover hover:text-ink focus-visible:focus-ring',
    // Timeline
    timeline: 'grid min-w-fit grid-cols-[10rem_auto]',
    timelineCorner: 'sticky top-0 left-0 z-30 border-r border-b border-line bg-surface',
    timelineHeader: 'sticky top-0 z-20 flex border-b border-line bg-surface',
    timelineHour: 'w-(--hour-width) shrink-0 border-l border-line-soft px-1.5 py-2 font-mono text-[11px] leading-none text-subtle first:border-l-0 data-[day-start]:border-line',
    timelineResource: 'sticky left-0 z-10 flex h-12 items-center truncate border-r border-b border-line bg-surface px-3 text-sm font-medium',
    timelineTrack: [
      'relative h-12 w-[calc(var(--hours)*var(--hour-width))] border-b border-line select-none',
      'bg-[linear-gradient(to_right,var(--color-line-soft)_1px,transparent_1px)] bg-size-[var(--hour-width)_100%]',
      'data-[editable]:cursor-crosshair',
    ].join(' '),
    timelineWrap: 'group/span z-[1] py-1 data-[dragging]:z-10 data-[resizing]:z-10 data-[drawing]:z-10',
    empty: 'px-3 py-6 text-center text-sm text-subtle',
    footer: 'flex flex-wrap items-center gap-3 border-t border-line px-3 py-2 text-xs text-subtle',
  },
  variants: {
    horizontal: {
      true: {
        head: 'static @container/calendar-head min-w-0 grid-cols-[auto_repeat(var(--days),minmax(0,1fr))]',
        dayHeader: 'justify-center overflow-hidden px-0',
        dayHeaderName: '@max-[36rem]/calendar-head:hidden',
        // (a short event on a day row stays wide enough to see and click)
        eventWrap: '@container/hour-event min-w-3',
      },
    },
    color: Object.fromEntries(Object.entries(controlColors).map(([key, value]) => [key, { event: value }])) as Record<
      keyof typeof controlColors,
      { event: string }
    >,
    variant: {
      // (a tinted event marks its start with a bar in its colour, so events back to back stay apart)
      soft: { event: 'border-l-3 border-(--control) bg-[color-mix(in_srgb,var(--control)_22%,var(--color-surface))] pl-1.5 text-ink' },
      solid: { event: 'border border-(--control) bg-(--control) text-[color:var(--control-on,white)]' },
      outline: { event: 'border border-l-3 border-(--control) bg-surface pl-1.5 text-ink' },
      striped: {
        event: [
          'border border-l-3 border-(--control) pl-1.5 text-ink',
          'bg-[repeating-linear-gradient(135deg,color-mix(in_srgb,var(--control)_22%,transparent)_0_1px,var(--color-surface)_1px_8px)]',
        ].join(' '),
      },
    },
  },
  defaultVariants: { color: 'primary', variant: 'soft' },
})

/** Classes for the EventCalendar's parts, merged over `eventCalendarTheme` */
export type IEventCalendarUi = Partial<Record<keyof typeof eventCalendarTheme.slots, string>>
