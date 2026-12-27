import { tv } from '../../theme/tv'

/**
 * The Tooltip bubble. Every Tooltip shares one bubble (TooltipHost); the declaration that shows it brings its `ui`.
 * The side the bubble sits on (`data-side` on the root) turns its arrow towards the trigger. Its size never follows the
 * room left (`--available-width`, `--available-height`, or the shrink-to-fit `w-max` avoids): measured before its
 * content arrives, the empty bubble fits anywhere, the room becomes the cap, and the filled bubble stays squeezed
 * there or flips with the wrong width, over its own trigger
 */
export const tooltipTheme = tv({
  slots: {
    base: 'fixed top-0 right-auto bottom-auto left-0 m-0 overflow-visible w-max max-w-[min(92vw,calc(100vw-1rem))] rounded-custom border border-line bg-surface px-2 py-1 text-[0.8125rem] text-ink',
    arrow: 'absolute size-2 rotate-45 border-line bg-inherit',
    content: 'flex max-w-60 flex-col gap-[2px]',
    title: 'text-sm',
    description: 'text-xs leading-tight text-muted',
  },
  variants: {
    side: {
      top: { arrow: '-bottom-1 border-r border-b' },
      bottom: { arrow: '-top-1 border-t border-l' },
      left: { arrow: '-right-1 border-t border-r' },
      right: { arrow: '-left-1 border-b border-l' },
    },
    // A hover bubble closes once the pointer leaves the trigger, so it must not take the pointer from it: hiding under
    // the pointer would bring the pointer back to the trigger and open it again, forever
    hover: { true: { base: 'pointer-events-none' } },
    // (inside a Btn the bubble would inherit its weight and case)
    plainFont: { true: { base: 'font-normal normal-case leading-normal' } },
    // A title stands out only over a description; alone, it reads as a plain label
    withDescription: { true: { title: 'font-semibold' } },
  },
  defaultVariants: { side: 'top', plainFont: false, hover: false, withDescription: false },
})

/** Classes for the Tooltip's parts, merged over `tooltipTheme` */
export type ITooltipUi = Partial<Record<keyof typeof tooltipTheme.slots, string>>
