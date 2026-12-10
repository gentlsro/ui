import { tv } from '../../theme/tv'

/**
 * The ScrollArea look (from gentl-solid): native scrolling with thin overlay pill scrollbars that show on hover or
 * scroll and take no layout width, so Windows and Linux match macOS without shifting the content when it starts to
 * overflow. The `ui` prop merges over it: a class that conflicts with a default replaces it
 */
export const scrollAreaTheme = tv({
  slots: {
    base: 'relative flex min-h-0 flex-col overflow-hidden',
    viewport: 'min-h-0 w-full grow outline-none [&::-webkit-scrollbar]:hidden',
    content: '',
    scrollbar:
      'group/scrollbar z-1 flex touch-none p-0.5 opacity-0 transition-opacity duration-150 select-none data-visible:opacity-100 data-[orientation=horizontal]:h-2.5 data-[orientation=horizontal]:flex-row data-[orientation=vertical]:w-2.5 data-[orientation=vertical]:flex-col',
    thumb:
      'relative shrink-0 rounded-full bg-ink/20 transition-colors group-hover/scrollbar:bg-ink/35 data-dragging:bg-ink/50',
    corner: 'bg-transparent',
  },
})

/** Classes for the ScrollArea's parts, merged over `scrollAreaTheme` */
export type IScrollAreaUi = Partial<Record<keyof typeof scrollAreaTheme.slots, string>>
