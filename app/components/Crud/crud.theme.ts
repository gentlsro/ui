// @unocss-include
import { tv } from '../../theme/tv'

/**
 * The CrudBtns bar. Below `lg` its buttons (the slots' included) drop their labels and side padding to save room;
 * with `labels` the gap grows. (`.btn-label` is Btn's label hook: one of its two label branches has no `data-slot`)
 */
export const crudBtnsTheme = tv({
  slots: {
    base: [
      'relative flex items-center gap-x-1 rounded-custom border border-dashed border-line bg-surface p-1 hover:border-faint',
      'max-lg:[&_[data-slot=btn]]:px-1 max-lg:[&_[data-slot=btn]_.btn-label]:hidden',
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
