import { tv } from '../../theme/tv'

/**
 * The Menu panel. Dialog uses the same slot names (`base`, `overlay`, `header`, `title`, `content`), so a MenuProxy's
 * `ui` means the same parts whichever of the two it renders. The panel grows from the side its trigger is on
 * (`data-placement`); `data-state` is `open` until its leave transition starts
 */
export const menuTheme = tv({
  slots: {
    base: [
      'fixed top-0 left-0 z-(--zIndex) flex max-h-[95%] max-w-[95vw] grow flex-col rounded-custom border border-line bg-surface text-sm',
      'shadow-lg shadow-black/10',
    ].join(' '),
    overlay: 'fixed inset-0 z-(--zIndex) bg-transparent transition-[background-color] duration-(--transitionDuration) ease-out data-[state=open]:bg-scrim',
    arrow: 'absolute -z-1 size-2 rotate-45 border-line bg-surface',
    // (as dense as the items: the title lines up with their labels, the close button with their right edge)
    header: 'flex min-h-9 shrink-0 items-center gap-2 rounded-t-custom border-b border-line-soft py-1 pr-1 pl-3.5 text-[0.8125rem] leading-5 font-semibold text-ink',
    title: 'm-0 grow',
    close: 'self-start text-subtle hover:text-ink',
    content: 'relative flex min-h-0 max-h-[inherit] grow flex-col gap-1 overflow-auto rounded-custom bg-inherit p-1',
  },
  variants: {
    placement: {
      'top': { base: 'origin-bottom', arrow: '-bottom-1 border-r border-b' },
      'top-start': { base: 'origin-bottom-left', arrow: '-bottom-1 border-r border-b' },
      'top-end': { base: 'origin-bottom-right', arrow: '-bottom-1 border-r border-b' },
      'bottom': { base: 'origin-top', arrow: '-top-1 border-t border-l' },
      'bottom-start': { base: 'origin-top-left', arrow: '-top-1 border-t border-l' },
      'bottom-end': { base: 'origin-top-right', arrow: '-top-1 border-t border-l' },
      'left': { base: 'origin-right', arrow: '-right-1 border-t border-r' },
      'left-start': { base: 'origin-top-right', arrow: '-right-1 border-t border-r' },
      'left-end': { base: 'origin-bottom-right', arrow: '-right-1 border-t border-r' },
      'right': { base: 'origin-left', arrow: '-left-1 border-b border-l' },
      'right-start': { base: 'origin-top-left', arrow: '-left-1 border-b border-l' },
      'right-end': { base: 'origin-bottom-left', arrow: '-left-1 border-b border-l' },
    },
    // (on top of its reference: it grows from its middle)
    cover: { true: { base: 'origin-center' } },
    dense: { true: { content: 'p-0' } },
    movable: { true: { header: 'cursor-move touch-none' } },
  },
  defaultVariants: { placement: 'bottom', cover: false, dense: false, movable: false },
})

/** Classes for the Menu's parts, merged over `menuTheme` */
export type IMenuUi = Partial<Record<keyof typeof menuTheme.slots, string>>
