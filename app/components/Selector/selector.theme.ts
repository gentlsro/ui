import { tv } from '../../theme/tv'
import { INPUT_ICON_SIZE } from '../InputWrapper/input-wrapper.theme'

/**
 * What the Selector adds to the input shell (`inputWrapperTheme`, whose slots its `ui` also takes): the selected
 * values inside the control, the dropdown icon, and the frame while the menu is open. The open state is
 * `data-state="open"` on the root for selectors outside the component
 */
export const selectorTheme = tv({
  slots: {
    // (the selected values of a multi Selector: its chips, wrapping into rows unless they scroll sideways)
    inner: '',
    dropdownIcon: 'i-lucide:chevrons-up-down inline shrink-0 cursor-pointer text-muted',
    // (merged into the shell's `border` while the menu is open)
    border: '',
  },
  variants: {
    size: {
      xs: { dropdownIcon: INPUT_ICON_SIZE.xs },
      sm: { dropdownIcon: INPUT_ICON_SIZE.sm },
      md: { dropdownIcon: INPUT_ICON_SIZE.md },
      lg: { dropdownIcon: INPUT_ICON_SIZE.lg },
    },
    open: { true: { border: 'border-primary-ink/50' } },
    // (a chip never gets wider than the field: its label truncates instead, down to the chip's own `min-w-*` from
    // `chipProps.ui`)
    wrap: { true: { inner: 'flex flex-wrap items-center gap-1 *:max-w-full [&>:not([data-slot=chip])]:min-w-0' } },
    // (a menu as wide as the field joins it: the field's edge on the menu's side is square from `sm` up)
    joined: { top: { border: 'sm:rounded-t-none' }, bottom: { border: 'sm:rounded-b-none' } },
  },
  defaultVariants: { size: 'md', open: false, wrap: true },
})

/** Classes for the Selector's own parts, merged over `selectorTheme` */
export type ISelectorUi = Partial<Record<Exclude<keyof typeof selectorTheme.slots, 'base' | 'border'>, string>>
