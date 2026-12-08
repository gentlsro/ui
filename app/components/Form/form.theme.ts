// @unocss-include
import { tv } from '../../theme/tv'

/**
 * The Form look (gentl-solid's `formTheme`): `base` is the `<form>`, `content` wraps the default slot, `controls` is
 * the bar with the buttons. The bar sticks to the bottom, or with `controlsOnTop` sits first and sticks to the top
 */
export const formTheme = tv({
  slots: {
    base: 'flex grow flex-col gap-2 overflow-auto',
    content: 'relative flex grow flex-col gap-2 overflow-auto p-2',
    controls: 'sticky bottom-0 z-1 flex shrink-0 items-center gap-2 rounded-b-custom border-t border-line bg-surface px-2 py-1',
  },
  variants: {
    controlsOnTop: {
      true: { controls: 'order-first rounded-t-custom rounded-b-none border-t-0 border-b' },
    },
  },
  defaultVariants: { controlsOnTop: false },
})

/**
 * The FormControls look: `base` is the submit wrapper (Cancel, the slots and submit), `hint` the keyboard shortcut
 * badge on a button. While a form with edit controls is read-only, the Edit button covers Cancel and submit, which
 * turn invisible (`readonly`)
 */
export const formControlsTheme = tv({
  slots: {
    base: 'relative ml-auto flex gap-2',
    submit: 'w-40 bg-primary text-on-primary',
    cancel: 'w-auto',
    hint: 'absolute! -top-1 right-1',
  },
  variants: {
    readonly: { true: { submit: 'invisible', cancel: 'invisible' } },
  },
  defaultVariants: { readonly: false },
})

/**
 * Classes for the Form's parts, merged over the themes: `base`, `content` and `controls` (`formTheme`),
 * `submitWrapper`, `submit`, `cancel` and `hint` (`formControlsTheme`), and `editWrapper` and `edit` (the
 * CrudEditBtn's `base` and `btn`)
 */
export type IFormUi = Partial<Record<keyof typeof formTheme.slots, string>> & {
  submitWrapper?: string
  submit?: string
  cancel?: string
  hint?: string
  editWrapper?: string
  edit?: string
}
