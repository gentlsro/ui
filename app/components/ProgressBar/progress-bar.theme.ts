import { tv } from '../../theme/tv'

/**
 * The ProgressBar look. Two stacked label layers share the exact same centered box: `label` sits over the unfilled
 * `track` in `text-ink`, while `labelFill` sits above the filled `bar` in a contrasting colour and is clipped to the
 * filled width via `clip-path`, producing a sharp colour split right at the progress edge in both light and dark modes.
 */
export const progressBarTheme = tv({
  slots: {
    base: 'relative isolate flex h-8 w-full overflow-hidden rounded-custom border border-line-soft bg-surface-muted',
    track: 'absolute inset-0 bg-surface-muted',
    bar: 'absolute inset-y-0 left-0 transition-[width] duration-200 ease-out',
    label: 'pointer-events-none absolute inset-0 z-1 flex items-center justify-center px-2 text-xs font-medium whitespace-nowrap text-ink tabular-nums select-none',
    labelFill: 'pointer-events-none absolute inset-0 z-2 flex items-center justify-center px-2 text-xs font-medium whitespace-nowrap tabular-nums transition-[clip-path] duration-200 ease-out select-none',
  },
  variants: {
    color: {
      primary: {
        bar: 'bg-primary-ink',
        labelFill: 'text-on-primary-ink',
      },
      secondary: {
        bar: 'bg-secondary-ink',
        labelFill: 'text-on-primary-ink',
      },
      positive: {
        bar: 'bg-positive-ink',
        labelFill: 'text-on-primary-ink',
      },
      negative: {
        bar: 'bg-danger-ink',
        labelFill: 'text-on-primary-ink',
      },
      warning: {
        bar: 'bg-warning-ink',
        labelFill: 'text-on-primary-ink',
      },
      info: {
        bar: 'bg-info-ink',
        labelFill: 'text-on-primary-ink',
      },
    },
  },
  defaultVariants: {
    color: 'primary',
  },
})

export type IProgressBarColor = NonNullable<Parameters<typeof progressBarTheme>[0]>['color']

/** Classes for the ProgressBar's parts, merged over `progressBarTheme` */
export type IProgressBarUi = Partial<Record<keyof typeof progressBarTheme.slots, string>>
