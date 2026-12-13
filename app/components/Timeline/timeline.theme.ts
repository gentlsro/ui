import { tv } from '../../theme/tv'

/**
 * The Timeline look (gentl-solid's). Each event is a grid: its rail (the marker, and the line to the next event), the
 * event (title, time, description, actions) on one side, and with `timePlacement="opposite"` or `align="alternate"`
 * its time on the other. A vertical timeline lays the sides left and right of the rail, a horizontal one above and
 * below (rows shared across events through a subgrid, so the markers line up). An upcoming event is grey until
 * reached; a complete one draws the line after it in its colour. `variant="solid"` fills the markers. The event's
 * colours come in as `--timeline-ink` (on the surface), `--timeline-fill` and `--timeline-on` (on the fill)
 */
export const timelineTheme = tv({
  slots: {
    base: 'w-full min-w-0 [--timeline-space:1.25rem] [--timeline-gap:0.75rem]',
    item: 'relative grid min-w-0 rounded-custom outline-none focus-visible:focus-ring last:[&_[data-slot=timeline-connector]]:hidden',
    rail: 'relative flex',
    marker: [
      'relative z-1 flex size-(--timeline-marker) shrink-0 items-center justify-center rounded-full border-2 text-(--timeline-ink) [&>[data-slot=timeline-icon]]:size-3/5',
      'data-upcoming:border-line data-upcoming:bg-surface data-upcoming:text-faint',
    ],
    // (the status dot of a marker without an icon)
    dot: 'size-1/3 rounded-full bg-current',
    connector: 'absolute bg-line data-complete:bg-(--timeline-ink)',
    body: 'min-w-0',
    opposite: 'min-w-0 text-xs text-subtle',
    // (a heading level keeps the timeline's text size, not the page's heading styles)
    title: 'm-0 text-[length:inherit] leading-tight font-semibold text-ink',
    time: 'block text-xs text-subtle',
    description: 'mt-1 text-sm text-muted',
    actions: 'mt-2',
    loadMore: 'mt-3 w-fit',
  },
  variants: {
    orientation: {
      vertical: {
        base: 'flex flex-col',
        item: 'gap-x-(--timeline-gap) pb-(--timeline-space) last:pb-0',
        rail: 'flex-col items-center self-stretch',
        connector: 'start-[calc(50%-1px)] top-(--timeline-marker) -bottom-(--timeline-space) w-0.5',
        opposite: 'pt-[calc((var(--timeline-marker)-1rem)/2)]',
      },
      horizontal: {
        base: 'grid auto-cols-[minmax(var(--timeline-min,7rem),1fr)] grid-flow-col overflow-x-auto p-1',
        item: 'grid-rows-subgrid gap-y-2 pe-(--timeline-gap)',
        rail: 'items-center',
        connector: 'start-(--timeline-marker) -end-(--timeline-gap) top-[calc(50%-1px)] h-0.5',
      },
    },
    variant: {
      outline: {
        marker: 'border-line bg-surface data-complete:border-current data-current:border-current data-current:ring-4 data-current:ring-(--timeline-ink)/25',
      },
      solid: {
        marker: 'border-(--timeline-fill) bg-(--timeline-fill) text-(--timeline-on) data-current:ring-4 data-current:ring-(--timeline-ink)/25',
      },
    },
    size: {
      sm: { base: 'text-sm [--timeline-marker:1rem]' },
      md: { base: '[--timeline-marker:1.5rem]' },
      lg: { base: 'text-lg [--timeline-marker:2rem]' },
    },
  },
  defaultVariants: { orientation: 'vertical', variant: 'outline', size: 'md' },
})

/** Classes for the Timeline's parts, merged over `timelineTheme` */
export type ITimelineUi = Partial<Record<keyof typeof timelineTheme.slots, string>>

/**
 * The marker and line colour of each role: what draws on the surface (`ink`), the fill, and what draws on the fill.
 * Only primary and secondary have an `on-*` token; the status fills take white text (as Badge and Banner do)
 */
export const TIMELINE_COLORS = {
  primary: { ink: 'var(--color-primary-ink)', fill: 'var(--color-primary)', on: 'var(--color-on-primary)' },
  secondary: { ink: 'var(--color-secondary-ink)', fill: 'var(--color-secondary)', on: 'var(--color-on-secondary)' },
  neutral: { ink: 'var(--color-neutral-ink)', fill: 'var(--color-neutral)', on: 'white' },
  negative: { ink: 'var(--color-danger-ink)', fill: 'var(--color-danger-strong)', on: 'white' },
  positive: { ink: 'var(--color-positive-ink)', fill: 'var(--color-positive)', on: 'white' },
  warning: { ink: 'var(--color-warning-ink)', fill: 'var(--color-warning)', on: 'white' },
  info: { ink: 'var(--color-info-ink)', fill: 'var(--color-info)', on: 'white' },
} as const

export type ITimelineColorRole = keyof typeof TIMELINE_COLORS
