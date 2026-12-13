import { tv } from '../../theme/tv'

/**
 * The ProgressBar look. The root is a grid: an optional `header` row (the `caption` and, on `top`, the `value`), then
 * the `track` (the bar's box) with the `value` after it on `end`. Inside the track, `buffer` and `bar` fill from the
 * start. Two stacked label layers share the exact same centred box: `label` sits over the unfilled track in `text-ink`,
 * while `labelFill` sits above the filled `bar` in a contrasting colour and is clipped to the filled width via
 * `clip-path`, producing a sharp colour split right at the progress edge in both light and dark modes. With `segments`
 * the track lays out one `segment` box per step, each with its own `bar`.
 *
 * The motion (the indeterminate sweep, moving stripes) and the stripes themselves are drawn by the component's CSS,
 * keyed on `data-state` and `data-striped`.
 */
export const progressBarTheme = tv({
  slots: {
    base: 'grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5',
    header: 'col-span-full flex min-w-0 items-baseline gap-3',
    caption: 'min-w-0 truncate text-sm font-medium text-ink',
    value: 'ms-auto shrink-0 text-xs font-medium whitespace-nowrap text-muted tabular-nums',
    track: 'relative isolate col-span-full flex overflow-hidden rounded-custom border border-line-soft bg-surface-muted',
    segment: 'relative min-w-0 flex-1 overflow-hidden rounded-custom border border-line-soft bg-surface-muted',
    buffer: 'absolute inset-y-0 left-0 transition-[width] duration-200 ease-out motion-reduce:transition-none',
    bar: 'absolute inset-y-0 left-0 transition-[width] duration-200 ease-out motion-reduce:transition-none',
    label: 'pointer-events-none absolute inset-0 z-1 flex items-center justify-center px-2 text-xs font-medium whitespace-nowrap text-ink tabular-nums select-none',
    labelFill: 'pointer-events-none absolute inset-0 z-2 flex items-center justify-center px-2 text-xs font-medium whitespace-nowrap tabular-nums transition-[clip-path] duration-200 ease-out select-none motion-reduce:transition-none',
  },
  variants: {
    size: {
      xs: {
        track: 'h-1 rounded-full border-0 bg-track',
        segment: 'rounded-full border-0 bg-track',
        bar: 'rounded-full',
        buffer: 'rounded-full',
      },
      sm: {
        track: 'h-2 rounded-full border-0 bg-track',
        segment: 'rounded-full border-0 bg-track',
        bar: 'rounded-full',
        buffer: 'rounded-full',
      },
      md: {
        track: 'h-6',
      },
      lg: {
        track: 'h-8',
      },
    },
    // After `size`, so a segmented track drops the box it hands to its segments
    segmented: {
      true: {
        track: 'gap-1 overflow-visible rounded-none border-0 bg-transparent',
      },
    },
    end: {
      true: {
        track: 'col-span-1',
      },
    },
    color: {
      primary: {
        bar: 'bg-primary-ink',
        buffer: 'bg-primary-ink/25',
        labelFill: 'text-on-primary-ink',
      },
      secondary: {
        bar: 'bg-secondary-ink',
        buffer: 'bg-secondary-ink/25',
        labelFill: 'text-on-primary-ink',
      },
      positive: {
        bar: 'bg-positive-ink',
        buffer: 'bg-positive-ink/25',
        labelFill: 'text-on-primary-ink',
      },
      negative: {
        bar: 'bg-danger-ink',
        buffer: 'bg-danger-ink/25',
        labelFill: 'text-on-primary-ink',
      },
      warning: {
        bar: 'bg-warning-ink',
        buffer: 'bg-warning-ink/25',
        labelFill: 'text-on-primary-ink',
      },
      info: {
        bar: 'bg-info-ink',
        buffer: 'bg-info-ink/25',
        labelFill: 'text-on-primary-ink',
      },
    },
  },
  defaultVariants: {
    color: 'primary',
    size: 'lg',
  },
})

export type IProgressBarColor = NonNullable<Parameters<typeof progressBarTheme>[0]>['color']

export type IProgressBarSize = NonNullable<NonNullable<Parameters<typeof progressBarTheme>[0]>['size']>

/** Classes for the ProgressBar's parts, merged over `progressBarTheme` */
export type IProgressBarUi = Partial<Record<keyof typeof progressBarTheme.slots, string>>
