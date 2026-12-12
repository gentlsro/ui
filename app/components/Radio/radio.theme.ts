import { controlColors } from '../../theme/control'
import { tv } from '../../theme/tv'

/**
 * The Radio look: a ring in the control colour (`--control`, as Checkbox) whose dot grows in when checked and shows
 * faintly on hover. The `ui` prop merges over these slots; state reaches the classes as variants here and as
 * `data-state` on the root
 */
export const radioTheme = tv({
  slots: {
    base: 'relative flex cursor-pointer items-center gap-2 rounded-custom px-2 outline-none select-none [-webkit-tap-highlight-color:transparent] focus-visible:focus-ring',
    // (the hidden native input that carries the value for forms)
    input: 'hidden',
    control: 'relative shrink-0 self-start text-(--control)',
    ring: 'fill-current',
    dot: 'origin-center scale-0 fill-current opacity-0 transition-all duration-350',
    // Match the control's centre to the label's first line at every size.
    label: 'self-start',
    // (the hover tint over the whole control)
    hover: 'pointer-events-none absolute inset-0 z-3 rounded-[inherit] group-hover/radio:bg-current/10',
  },
  variants: {
    size: {
      xs: { base: 'min-h-6', control: 'mt-[5px] size-3.5', label: 'py-[3px] text-[0.8125rem] leading-[18px]' },
      sm: { base: 'min-h-8', control: 'mt-2 size-4', label: 'py-1.5 text-sm leading-5' },
      md: { base: 'min-h-9', control: 'mt-2 size-5', label: 'py-1.5 text-sm leading-6' },
      lg: { base: 'min-h-11', control: 'mt-2.5 size-6', label: 'py-2.5 text-base leading-6' },
    },
    color: controlColors,
    checked: { true: { dot: 'scale-100 opacity-100' } },
    hover: { true: { base: 'group/radio' } },
    disabled: { true: { base: 'cursor-not-allowed opacity-50' } },
  },
  compoundVariants: [
    // Hovering an unchecked radio previews its dot
    { hover: true, checked: false, class: { dot: 'group-hover/radio:scale-100 group-hover/radio:opacity-60' } },
  ],
  defaultVariants: { size: 'sm', color: 'primary', checked: false },
})

/** Classes for the Radio's parts, merged over `radioTheme` */
export type IRadioUi = Partial<Record<keyof typeof radioTheme.slots, string>>

/** The RadioGroup look: its radios in a column, or a wrapping row when horizontal */
export const radioGroupTheme = tv({
  base: 'flex flex-col',
  variants: {
    orientation: {
      vertical: '',
      horizontal: 'flex-row flex-wrap gap-x-2',
    },
  },
  defaultVariants: { orientation: 'vertical' },
})
