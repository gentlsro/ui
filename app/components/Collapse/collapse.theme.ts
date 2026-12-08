// @unocss-include
import { tv } from '../../theme/tv'

/**
 * The Collapse look: a header that toggles a panel below it. The `ui` prop merges over these slots; the open state
 * reaches the classes as the `open` variant and selectors outside the component as `data-state` (`open` / `closed`)
 * on the root, the header and the panel. The panel's height animation is the component's own CSS
 */
export const collapseTheme = tv({
  slots: {
    base: 'relative flex flex-col',
    header: 'flex cursor-pointer items-center gap-2 rounded-custom border border-line bg-surface p-2 outline-none [transition:border-radius_var(--transitionDuration)_var(--transitionTimingFunction)] focus-visible:focus-ring',
    icon: 'shrink-0',
    text: 'flex grow flex-col',
    title: 'text-[0.875rem] font-semibold text-ink',
    subtitle: 'text-[0.75rem] leading-tight text-muted',
    // (the loader and the expand icon)
    right: 'flex shrink-0 items-center gap-1 self-center',
    expandIcon: 'i-majesticons:chevron-right transition-transform',
    content: 'flex flex-col overflow-auto rounded-b-custom border-x border-b border-line bg-surface',
    // (the padded box around the slot)
    contentInner: 'flex shrink-0 flex-col p-2',
  },
  variants: {
    open: {
      true: { header: 'rounded-b-none', expandIcon: 'rotate-90' },
    },
    // (over the content below instead of pushing it down)
    floating: {
      true: { content: 'absolute inset-x-0 top-0 bottom-0 z-100 translate-y-full' },
    },
  },
  defaultVariants: { open: false, floating: false },
})

/** Classes for the Collapse's parts, merged over `collapseTheme` */
export type ICollapseUi = Partial<Record<keyof typeof collapseTheme.slots, string>>
