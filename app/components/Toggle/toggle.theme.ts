import { tv } from '../../theme/tv'

/**
 * The Toggle look: a track with a bullet that slides to the end of the state (left unchecked, middle indeterminate,
 * right checked). `contained` keeps the bullet inside the track; otherwise it is larger and sticks out of it. The `ui`
 * prop merges over these slots; state reaches the classes as variants here and as `data-state` on the root
 */
export const toggleTheme = tv({
  slots: {
    base: 'relative flex cursor-pointer items-center gap-1.5 rounded-custom outline-none select-none [-webkit-tap-highlight-color:transparent] focus-visible:focus-ring',
    track: 'relative flex shrink-0 items-center self-start rounded-[var(--toggle-radius,9999px)] border border-transparent transition-colors duration-150',
    bullet: 'relative flex items-center justify-center rounded-[var(--toggle-bullet-radius,9999px)] bg-white shadow-xs ease-out [transition:translate_0.16s,box-shadow_0.15s]',
    icon: '',
    label: 'pr-2 text-ink',
    // (the hover tint over the whole control)
    hover: 'pointer-events-none absolute inset-0 z-3 rounded-[inherit] group-hover/toggle:bg-current/5',
  },
  variants: {
    size: {
      // The label's first line is centred on the track (padding + half the line = the track's margin + half its
      // height) and the label is as tall as the row, so a wrapped label keeps the track level with its first line
      xs: { label: 'py-[5px] text-[0.8125rem] leading-[18px]' },
      sm: { label: 'py-1.5 text-sm leading-5' },
      md: { label: 'py-[5px] text-sm leading-6' },
      lg: { label: 'py-1.5 text-base leading-7' },
      auto: {},
    },
    contained: { true: {}, false: {} },
    // Neutral muted track when unchecked -> primary accent when checked (modern UI convention)
    state: {
      checked: { track: 'bg-primary', bullet: 'translate-x-(--x-on) bg-white' },
      unchecked: { track: 'bg-track', bullet: 'translate-x-(--x-off) bg-white' },
      indeterminate: { track: 'bg-subtle/60', bullet: 'translate-x-(--x-mid) bg-white' },
    },
    hover: { true: { base: 'group/toggle', bullet: 'group-hover/toggle:ring-4 group-hover/toggle:ring-hover' } },
    readonly: { true: { base: 'cursor-default', track: 'border-dotted border-line opacity-75' } },
    disabled: { true: { base: 'cursor-not-allowed opacity-50' } },
  },
  compoundVariants: [
    // Track, bullet and the bullet's three stops. Contained: 1px from each end of the inside of the track, centred in
    // between. Not contained: a bullet taller than the track, overhanging both ends by the same amount
    { size: 'xs', contained: true, class: { base: '[--x-off:1px] [--x-mid:8px] [--x-on:15px]', track: 'mx-1.5 my-[5px] h-4.5 w-8', bullet: 'size-3.5' } },
    { size: 'xs', contained: false, class: { base: '[--x-off:-4px] [--x-mid:5px] [--x-on:14px]', track: 'my-[5px] mr-1.5 ml-2 h-4.5 w-8', bullet: 'size-5' } },
    { size: 'sm', contained: true, class: { base: '[--x-off:1px] [--x-mid:9px] [--x-on:17px]', track: 'mx-1.5 my-1.25 h-5.5 w-9.5', bullet: 'size-4.5' } },
    { size: 'sm', contained: false, class: { base: '[--x-off:-4px] [--x-mid:6px] [--x-on:16px]', track: 'my-1.25 mr-1.5 ml-3 h-5.5 w-9.5', bullet: 'size-6' } },
    { size: 'md', contained: true, class: { base: '[--x-off:1px] [--x-mid:11px] [--x-on:21px]', track: 'my-[5px] mr-2 ml-2.5 h-6 w-11', bullet: 'size-5' } },
    { size: 'md', contained: false, class: { base: '[--x-off:-6px] [--x-mid:7px] [--x-on:20px]', track: 'my-[5px] mr-2 ml-4 h-6 w-11', bullet: 'size-7' } },
    { size: 'lg', contained: true, class: { base: '[--x-off:1px] [--x-mid:11px] [--x-on:21px]', track: 'my-1.5 mr-2 ml-2.5 h-7 w-12', bullet: 'size-6' } },
    { size: 'lg', contained: false, class: { base: '[--x-off:-6px] [--x-mid:7px] [--x-on:20px]', track: 'my-1.5 mr-2 ml-4.5 h-7 w-12', bullet: 'size-8' } },

    // Read-only: subtle muted indicator
    { readonly: true, state: 'checked', class: { track: 'bg-primary/60' } },
    { readonly: true, state: 'unchecked', class: { track: 'bg-track/70' } },
  ],
  defaultVariants: { size: 'sm', contained: true, state: 'unchecked' },
})

/** Classes for the Toggle's parts, merged over `toggleTheme` */
export type IToggleUi = Partial<Record<keyof typeof toggleTheme.slots, string>>
