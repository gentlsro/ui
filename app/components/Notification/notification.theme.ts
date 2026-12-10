import { tv } from '../../theme/tv'

/**
 * The notifications host: a column of rows pinned to one edge of the viewport (or of the topmost modal dialog)
 */
export const notificationsTheme = tv({
  slots: {
    base: 'fixed z-(--zMax) flex w-84 max-w-[calc(100vw-2.5rem)] flex-col items-center justify-center gap-y-2 transition-transform md:w-96',
  },
  variants: {
    placement: {
      'top-left': { base: 'top-20 left-5' },
      'top': { base: 'top-20 left-1/2 -translate-x-1/2' },
      'top-right': { base: 'top-20 right-5 sm:right-20' },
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
 * One notification. Its type colours the left accent pill, icon and bottom countdown bar (`currentColor`), while the
 * card uses the elevated surface and ink/muted typography. `data-type` on the root carries the type for selectors
 * outside the component
 */
export const notificationRowTheme = tv({
  slots: {
    base: [
      'relative flex w-84 max-w-full flex-col gap-2 rounded-lg border border-line-soft bg-elevated py-3 pr-3 pl-4.5 shadow-popover md:w-96',
      'before:pointer-events-none before:absolute before:top-2.5 before:bottom-2.5 before:left-1.5 before:w-[3px] before:rounded-full before:bg-current before:content-[""]',
    ].join(' '),
    titleRow: 'flex w-full items-start gap-2.5',
    icon: 'mt-0.5 size-5 shrink-0',
    title: 'flex min-w-0 flex-1 flex-col gap-0.5',
    titleText: 'max-w-full text-sm leading-5 font-semibold break-words text-ink',
    close: '-mt-0.5 -mr-1 shrink-0 text-subtle hover:text-ink',
    subtitle: 'text-[13px] leading-snug break-words text-muted',
    subtitleItem: 'text-muted',
    progress: 'pointer-events-none absolute inset-x-0 bottom-0 h-0.5 overflow-hidden rounded-b-lg',
    progressBar: 'h-full bg-current/55',
    counter: 'absolute -top-2 -right-2 z-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-neutral px-1.5 text-[11px] font-semibold tabular-nums text-white shadow-sm ring-2 ring-elevated',
  },
  variants: {
    type: {
      positive: { base: 'text-positive-ink', counter: 'bg-positive-ink text-on-primary-ink' },
      negative: { base: 'text-danger-ink', counter: 'bg-danger-ink text-on-primary-ink' },
      warning: { base: 'text-warning-ink', counter: 'bg-warning-ink text-on-primary-ink' },
      info: { base: 'text-info-ink', counter: 'bg-info-ink text-on-primary-ink' },
      primary: { base: 'text-primary-ink', counter: 'bg-primary-ink text-on-primary-ink' },
      secondary: { base: 'text-secondary-ink', counter: 'bg-secondary-ink text-on-primary-ink' },
    },
    hasSubtitle: { true: {} },
  },
  defaultVariants: { hasSubtitle: false },
})

/** Classes for the notifications host, merged over `notificationsTheme` */
export type INotificationsUi = Partial<Record<keyof typeof notificationsTheme.slots, string>>

/** Classes for a notification's parts, merged over `notificationRowTheme` */
export type INotificationRowUi = Partial<Record<keyof typeof notificationRowTheme.slots, string>>
