import { tv } from '../../../theme/tv'

/**
 * The RangeInput look, after gentl-solid's: a thin rounded track, the filled indicator up to the thumb (or between a
 * range's thumbs) and round thumbs with a halo on hover and drag. The optional header holds the label and the formatted
 * value, `marks` draw ticks (with labels) under the track and the bubble shows a thumb's value while it is dragged or
 * focused. Orientation reaches the classes as `data-orientation` on every part, sizes and states as variants
 */
export const rangeInputTheme = tv({
  slots: {
    base: 'inline-flex w-full min-w-0 flex-col gap-1 align-middle data-[orientation=vertical]:h-40 data-[orientation=vertical]:w-auto data-[orientation=vertical]:items-center',
    header: 'flex items-baseline justify-between gap-2',
    label: 'min-w-0 truncate text-ink',
    value: 'shrink-0 text-muted tabular-nums',
    control: 'relative flex w-full cursor-pointer touch-none items-center px-2 select-none data-[orientation=vertical]:h-full data-[orientation=vertical]:px-0 data-[orientation=vertical]:py-2 data-[orientation=vertical]:w-auto data-[orientation=vertical]:min-h-0 data-[orientation=vertical]:flex-1 data-[orientation=vertical]:justify-center',
    track: 'relative w-full rounded-full bg-track data-[orientation=vertical]:h-full',
    indicator: 'rounded-full bg-primary-ink',
    thumb: 'group/thumb z-1 rounded-full border-2 border-primary-ink bg-surface shadow-sm transition-[box-shadow,scale] duration-150 has-focus-visible:focus-ring data-dragging:scale-110',
    bubble: 'pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 rounded-md bg-ink px-1.5 py-0.5 text-xs font-medium whitespace-nowrap text-surface tabular-nums opacity-0 shadow-md transition-opacity duration-150 data-[orientation=vertical]:bottom-auto data-[orientation=vertical]:left-full data-[orientation=vertical]:top-1/2 data-[orientation=vertical]:mb-0 data-[orientation=vertical]:ml-2 data-[orientation=vertical]:translate-x-0 data-[orientation=vertical]:-translate-y-1/2',
    marks: 'relative mx-2 data-[orientation=vertical]:hidden',
    mark: 'absolute top-0 flex -translate-x-1/2 flex-col items-center gap-0.5 text-subtle',
    tick: 'h-1.5 w-px bg-subtle/70',
    markLabel: 'text-xs whitespace-nowrap tabular-nums',
  },
  variants: {
    size: {
      sm: {
        header: 'text-xs',
        control: 'h-5 data-[orientation=vertical]:w-5',
        track: 'h-1 data-[orientation=vertical]:w-1',
        thumb: 'size-3.5',
      },
      md: {
        header: 'text-sm',
        control: 'h-6 data-[orientation=vertical]:w-6',
        track: 'h-1.5 data-[orientation=vertical]:w-1.5',
        thumb: 'size-4',
      },
      lg: {
        header: 'text-base',
        control: 'h-8 data-[orientation=vertical]:w-8',
        track: 'h-2 data-[orientation=vertical]:w-2',
        thumb: 'size-5',
      },
    },
    // The marks row is as tall as its labels, so the content under the slider doesn't overlap them
    labelledMarks: { true: { marks: 'h-6' }, false: { marks: 'h-2' } },
    // `active`: the bubble shows while its thumb is dragged, hovered or focused; `always`: all the time
    bubble: {
      active: { bubble: 'group-hover/thumb:opacity-100 group-has-focus-visible/thumb:opacity-100 group-data-dragging/thumb:opacity-100' },
      // (the control makes room for it above, so it doesn't cover the header)
      always: { control: 'mt-7 data-[orientation=vertical]:mt-0', bubble: 'opacity-100' },
      never: { bubble: 'hidden' },
    },
    editable: {
      true: { thumb: 'hover:ring-4 hover:ring-primary-ink/15 data-dragging:ring-6 data-dragging:ring-primary-ink/20' },
    },
    readonly: { true: { control: 'cursor-default', indicator: 'bg-primary-ink/60', thumb: 'border-primary-ink/60' } },
    disabled: { true: { base: 'opacity-50', control: 'cursor-not-allowed' } },
  },
  defaultVariants: { size: 'md', labelledMarks: false, bubble: 'active', editable: true },
})

/** Classes for the RangeInput's parts, merged over `rangeInputTheme` */
export type IRangeInputUi = Partial<Record<keyof typeof rangeInputTheme.slots, string>>
