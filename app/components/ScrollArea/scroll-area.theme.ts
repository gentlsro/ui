import { tv } from '../../theme/tv'

/**
 * The ScrollArea look: one part, the scrolling element, whose rails `perfect-scrollbar` draws. The `ui` prop merges
 * over it: a class that conflicts with a default replaces it
 */
export const scrollAreaTheme = tv({
  slots: {
    base: 'overflow-hidden',
  },
})

/** Classes for the ScrollArea's parts, merged over `scrollAreaTheme` */
export type IScrollAreaUi = Partial<Record<keyof typeof scrollAreaTheme.slots, string>>
