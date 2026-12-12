import { tv } from '../../theme/tv'

/**
 * The Skeleton look. The animations (`wave`, `blink`, `pulse`) are drawn by the component's own CSS, keyed on
 * `data-variant`: `wave` sweeps one viewport-wide shine over every skeleton, `blink` fades the bar to 40% and back. The `ui` prop merges over these slots: a class that conflicts with a default replaces it
 * (`:ui="{ base: 'bg-selected' }"`)
 */
export const skeletonTheme = tv({
  slots: {
    base: 'relative cursor-wait bg-hover',
  },
  variants: {
    variant: {
      wave: { base: 'z-1 overflow-hidden' },
      blink: {},
      pulse: {},
    },
  },
  defaultVariants: { variant: 'wave' },
})

export type SkeletonVariant = keyof typeof skeletonTheme.variants.variant

/** Classes for the Skeleton's parts, merged over `skeletonTheme` */
export type ISkeletonUi = Partial<Record<keyof typeof skeletonTheme.slots, string>>
