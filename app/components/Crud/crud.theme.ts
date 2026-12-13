import { tv } from '../../theme/tv'

/**
 * The CrudBtns bar. Below `lg` its buttons (the slots' included) drop their labels and side padding to save room;
 * with `labels` the gap grows
 */
export const crudBtnsTheme = tv({
  slots: {
    base: [
      'relative flex items-center gap-x-1 rounded-custom border border-dashed border-line bg-surface p-1 hover:border-faint',
      'max-lg:[&_[data-slot=btn]]:px-1 max-lg:[&_[data-slot=btn]_[data-slot=label]]:hidden',
    ].join(' '),
  },
  variants: {
    labels: { true: { base: 'gap-x-2' } },
  },
  defaultVariants: { labels: false },
})

/** Classes for the CrudBtns' parts, merged over `crudBtnsTheme` */
export type ICrudBtnsUi = Partial<Record<keyof typeof crudBtnsTheme.slots, string>>

/**
 * The CrudEditBtn: `base` is the cover over the form's Cancel and submit while it is read-only, `btn` the Edit button,
 * filled with the primary colour while enabled
 */
export const crudEditBtnTheme = tv({
  slots: {
    base: 'absolute inset-y-0 right-0 flex min-w-full items-center justify-center rounded-[inherit] bg-surface',
    btn: 'w-full md:min-w-40 not-[[data-disabled]]:bg-primary not-[[data-disabled]]:text-on-primary',
    icon: 'size-4! mr-2',
  },
})

/** Classes for the CrudEditBtn's parts, merged over `crudEditBtnTheme` */
export type ICrudEditBtnUi = Partial<Record<keyof typeof crudEditBtnTheme.slots, string>>

/**
 * The confirmation uses the trigger's name on desktop and a titled dialog on small screens. `trigger` keeps a button
 * that its row only shows on hover on screen while its confirmation is open (important, so it beats the row's rule)
 */
export const crudConfirmationTheme = tv({
  slots: {
    trigger: 'aria-expanded:flex! aria-expanded:visible!',
    base: 'h-auto w-60 min-w-0',
    icon: 'mx-auto mt-1 size-8 shrink-0',
    confirmationText: 'px-2 py-1 text-center text-sm text-ink',
    confirmBtn: 'w-full',
  },
  variants: {
    action: {
      delete: { icon: 'i-lucide:triangle-alert text-danger-ink', confirmBtn: 'bg-danger-strong text-white' },
      archive: { icon: 'i-lucide:archive text-primary-ink' },
      restore: { icon: 'i-lucide:archive-restore text-primary-ink' },
    },
  },
})
