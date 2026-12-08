// @unocss-include
import { tv } from '../../theme/tv'

/**
 * The Chip look: a small bordered label with an optional icon, copy and remove button. The `ui` prop merges over
 * these slots: a class that conflicts with a default replaces it (`:ui="{ base: 'h-8' }"`)
 */
export const chipTheme = tv({
  slots: {
    base: 'relative flex h-5 items-center gap-2 rounded-custom border border-line py-[3px] pl-2',
    icon: 'shrink-0',
    label: 'grow truncate text-[0.75rem] leading-tight',
  },
  variants: {
    removable: { true: { base: 'pr-1' }, false: { base: 'pr-2' } },
    interactive: { true: { base: 'cursor-pointer' } },
    // (the copy button's confirmation bubble shows outside the chip)
    copyable: { true: { base: 'overflow-visible' } },
    center: { true: { base: 'justify-center' } },
  },
  defaultVariants: { removable: false },
})

/** Classes for the Chip's parts, merged over `chipTheme` */
export type IChipUi = Partial<Record<keyof typeof chipTheme.slots, string>>
