// @unocss-include
import { tv } from '../../theme/tv'

/**
 * The Badge look: anchored to its parent's top-right corner, or `inline` in the flow. Uncoloured unless `color` is
 * set, so a badge can take its parent's colours. The `ui` prop merges over these slots: a class that conflicts with a
 * default replaces it (`:ui="{ base: 'rounded-full' }"` drops `rounded-lg`)
 */
export const badgeTheme = tv({
  slots: {
    base: 'flex min-w-5 items-center justify-center rounded-lg border-2 border-inherit text-center font-mono text-xs leading-3 font-normal',
  },
  variants: {
    inline: {
      false: { base: 'absolute -top-1 -right-1' },
      true: { base: 'px-1.5 py-[2px]' },
    },
    color: {
      primary: { base: 'bg-primary text-on-primary' },
      secondary: { base: 'bg-secondary text-on-secondary' },
      positive: { base: 'bg-positive text-white' },
      warning: { base: 'bg-warning text-white' },
      negative: { base: 'bg-danger-strong text-white' },
      info: { base: 'bg-info text-white' },
      neutral: { base: 'bg-selected text-ink' },
    },
  },
  defaultVariants: { inline: false },
})

export type BadgeColor = keyof typeof badgeTheme.variants.color

/** Classes for the Badge's parts, merged over `badgeTheme` */
export type IBadgeUi = Partial<Record<keyof typeof badgeTheme.slots, string>>
