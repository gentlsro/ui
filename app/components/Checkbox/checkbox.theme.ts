import { controlColors } from '../../theme/control'
import { tv } from '../../theme/tv'

/**
 * The Checkbox look. The `ui` prop merges over these slots: a class that conflicts with a default replaces it
 * (`:ui="{ box: 'rounded-full' }"` drops `rounded`), the rest stays. State reaches the classes as variants here and as
 * `data-state` on the root for selectors outside the component
 */
export const checkboxTheme = tv({
  slots: {
    base: 'relative flex cursor-pointer items-start gap-2 rounded-custom outline-none select-none focus-visible:focus-ring',
    box: 'flex shrink-0 items-center justify-center self-start border-[1.5px] border-field-border bg-surface text-[color:var(--control-on,white)] shadow-control transition-colors duration-150',
    // (the hidden native input that carries the value for forms)
    input: 'hidden',
    // (drawn once when checked: the stroke's dash runs from its full length to 0)
    check: 'size-full p-px fill-none stroke-current stroke-3 [stroke-dasharray:23] [stroke-dashoffset:23] [stroke-linecap:round] [stroke-linejoin:round] animate-[g-draw_250ms_ease-out_forwards]',
    dash: 'h-0.5 w-2/3 rounded-sm bg-current',
    // The first line's centre sits on the box's centre (padding + half the line = the box's margin + half its size), so a
    // label that wraps keeps the box level with its first line. A fixed line height per size keeps that true for any font
    label: 'py-1.5 leading-5 text-ink',
  },
  variants: {
    size: {
      xs: { base: 'min-h-6 px-1', box: 'my-1 size-4 rounded-sm', label: 'py-[3px] text-[0.8125rem] leading-[18px]' },
      sm: { base: 'min-h-8 px-1.5', box: 'my-[7px] size-[18px] rounded-[calc(var(--radius-custom)-2px)]', label: 'text-sm' },
      md: { base: 'min-h-9 px-[7px]', box: 'my-2 size-5 rounded-[calc(var(--radius-custom)-2px)]', label: 'text-sm leading-6' },
      lg: { base: 'min-h-11 px-2', box: 'my-2.5 size-6 rounded-md', label: 'py-2.5 text-base leading-6' },
    },
    color: controlColors,
    filled: { true: { box: 'border-(--control) bg-(--control)' } },
    hover: { true: { base: 'hover:bg-hover/70' } },
    disabled: { true: { base: 'cursor-not-allowed opacity-50' } },
    readonly: { true: { base: 'cursor-default', box: 'border-dotted opacity-70' } },
  },
  compoundVariants: [{ disabled: true, filled: false, class: { box: 'border-line' } }],
  defaultVariants: { size: 'sm', color: 'primary', filled: false },
})

/** Classes for the Checkbox's parts, merged over `checkboxTheme` */
export type ICheckboxUi = Partial<Record<keyof typeof checkboxTheme.slots, string>>
