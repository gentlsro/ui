import { tv } from '../../theme/tv'

/**
 * The Dialog box. Its slot names match the Menu's (`base`, `overlay`, `header`, `title`, `content`), so a MenuProxy's
 * `ui` means the same parts whichever of the two it renders; `wrapper` is the Dialog's own (the full-viewport frame
 * that places the box). The box hugs the edge named by `position` (`data-position` on the wrapper)
 */
export const dialogTheme = tv({
  slots: {
    overlay: 'fixed inset-0 z-(--zIndex) bg-transparent transition-[background-color] duration-(--transitionDuration) ease-out data-[state=open]:bg-scrim starting:data-[state=open]:bg-transparent',
    wrapper: [
      'pointer-events-none fixed z-(--zIndex) flex',
      'top-(--visual-viewport-offset-top,0px) left-(--visual-viewport-offset-left,0px)',
      'h-(--visual-viewport-height,100dvh) w-(--visual-viewport-width,100dvw)',
    ].join(' '),
    base: [
      'pointer-events-auto flex h-120 max-h-[min(95%,var(--dialogMaxHeight))] w-100 max-w-[95vw] flex-col overflow-auto rounded-xl border border-line-soft',
      'bg-elevated shadow-popover',
    ].join(' '),
    header: 'flex min-h-12 items-center gap-2 border-b border-line-soft bg-elevated py-2 pr-2 pl-4',
    title: 'm-0 grow text-[0.9375rem] leading-6 font-semibold tracking-tight text-ink',
    close: 'self-start text-subtle hover:text-ink',
    content: 'flex grow flex-col overflow-auto p-4',
  },
  variants: {
    position: {
      center: { wrapper: 'items-center justify-center' },
      top: { wrapper: 'items-start justify-center', base: 'rounded-t-none' },
      bottom: { wrapper: 'items-end justify-center', base: 'rounded-b-none' },
      left: { wrapper: 'items-center justify-start', base: 'rounded-l-none' },
      right: { wrapper: 'items-center justify-end', base: 'rounded-r-none' },
    },
    transition: { true: { base: 'transition-all duration-(--transitionDuration) ease-out' } },
    dense: { true: { content: 'p-0' } },
  },
  defaultVariants: { position: 'center', transition: true, dense: false },
})

/** Classes for the Dialog's parts, merged over `dialogTheme` */
export type IDialogUi = Partial<Record<keyof typeof dialogTheme.slots, string>>
