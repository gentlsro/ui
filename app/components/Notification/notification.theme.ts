// @unocss-include
import { tv } from '../../theme/tv'

/**
 * The notifications host: a column of rows pinned to one edge of the viewport (or of the topmost modal dialog)
 */
export const notificationsTheme = tv({
  slots: {
    base: 'fixed z-(--zMax) flex w-80 max-w-[calc(100vw-2.5rem)] flex-col items-center justify-center gap-y-1 transition-transform md:w-100',
  },
  variants: {
    placement: {
      'top-left': { base: 'top-20 left-5' },
      'top': { base: 'top-20 left-1/2 -translate-x-1/2' },
      'top-right': { base: 'top-20 right-10 sm:right-20' },
      'left': { base: 'top-1/2 left-5 -translate-y-1/2' },
      'right': { base: 'top-1/2 right-5 -translate-y-1/2' },
      'bottom-left': { base: 'bottom-5 left-5' },
      'bottom': { base: 'bottom-5 left-1/2 -translate-x-1/2' },
      'bottom-right': { base: 'bottom-5 right-5' },
    },
  },
  defaultVariants: { placement: 'top' },
})

/**
 * One notification. Its type colours the frame, the side bars and the icon (`currentColor`); the right bar's height
 * is the time left (`--progress`). `data-type` on the root carries the type for selectors outside the component
 */
export const notificationRowTheme = tv({
  slots: {
    base: [
      'relative flex w-80 max-w-full flex-col rounded-custom border border-current bg-surface/80 px-4 py-2 backdrop-blur-[2px] md:w-100',
      // (left bar, and the right bar that shrinks as the time runs out)
      'before:absolute before:top-0 before:left-0 before:h-full before:w-1 before:rounded-l-custom before:bg-current before:content-[""]',
      'after:absolute after:right-0 after:bottom-0 after:h-(--progress) after:w-1 after:rounded-r-custom after:bg-current after:content-[""]',
    ].join(' '),
    titleRow: 'flex w-full items-center gap-x-2',
    icon: 'mt-1.5 size-6 shrink-0 self-start',
    title: 'grow overflow-auto',
    titleText: 'max-w-full break-words',
    close: 'self-start text-danger-ink',
    subtitle: 'pt-1.5 pb-2 text-sm tracking-wide break-words text-ink',
    subtitleItem: 'list-inside pb-1 text-muted',
    counter: 'absolute -top-2 -right-4 z-1 min-w-7 rounded-lg border-2 border-current bg-inherit px-1 text-center text-inherit',
  },
  variants: {
    type: {
      positive: { base: 'text-positive-ink' },
      negative: { base: 'text-danger-ink' },
      warning: { base: 'text-warning-ink' },
      info: { base: 'text-info-ink' },
      primary: { base: 'text-primary-ink' },
      secondary: { base: 'text-secondary-ink' },
    },
    hasSubtitle: { true: { title: 'font-bold tracking-wide' } },
  },
  defaultVariants: { hasSubtitle: false },
})

/** Classes for the notifications host, merged over `notificationsTheme` */
export type INotificationsUi = Partial<Record<keyof typeof notificationsTheme.slots, string>>

/** Classes for a notification's parts, merged over `notificationRowTheme` */
export type INotificationRowUi = Partial<Record<keyof typeof notificationRowTheme.slots, string>>
