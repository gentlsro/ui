import { tv } from '../../theme/tv'

/**
 * The Chip look: a small bordered label with an optional icon, copy and remove button. The `ui` prop merges over
 * these slots: a class that conflicts with a default replaces it (`:ui="{ base: 'h-8' }"`)
 */
export const chipTheme = tv({
  slots: {
    base: 'relative flex h-6 items-center gap-1.5 rounded-md border border-line-soft bg-surface-muted py-0.5 pl-2 text-ink',
    icon: 'shrink-0 text-muted',
    label: 'grow truncate text-[0.75rem] leading-tight font-medium',
  },
  variants: {
    removable: { true: { base: 'pr-1' }, false: { base: 'pr-2' } },
    // (pressing pushes it in, like Btn: a slight shrink, which reduced motion leaves out, and a deeper tint)
    interactive: {
      true: {
        base: 'cursor-pointer transition-[background-color,border-color,scale] duration-150 ease-out active:bg-hover motion-safe:active:scale-[0.97] motion-safe:active:duration-75',
      },
    },
    disabled: { true: { base: 'cursor-not-allowed opacity-50' } },
    // (the copy button's confirmation bubble shows outside the chip)
    copyable: { true: { base: 'overflow-visible' } },
    center: { true: { base: 'justify-center' } },
  },
  defaultVariants: { removable: false },
})

/** Classes for the Chip's parts, merged over `chipTheme` */
export type IChipUi = Partial<Record<keyof typeof chipTheme.slots, string>>
