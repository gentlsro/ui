// @unocss-include
import { tv } from '../../theme/tv'

/**
 * The input shell's look: the frame every text-like input (TextInput, NumberInput, Selector, …) renders through
 * InputWrapper. The `ui` prop merges over these slots: a class that conflicts with a default replaces it
 * (`:ui="{ box: 'bg-transparent' }"` drops `bg-surface`), the rest stays.
 *
 * The border colours and the radius are CSS variables, so a class in `ui.base` or a `style` on the input sets them:
 * `--input-border`, `--input-border-hover` (the border's colour by default), `--input-border-focus` and
 * `--input-radius`. The control's size comes from `--fontSize`, `--lineHeight`, `--padding` and `--margin`, which
 * InputWrapper's CSS derives from the size, layout and label (`--field-h`, `--field-px`); a table row's edited cell
 * zeroes the last two.
 *
 * The grid of each layout is plain CSS in its component (InputWrapperRegular, …Inside, …Inline); state reaches the
 * classes as variants here and as data attributes on the root (`data-invalid`, `data-readonly`, …) for selectors
 * outside the component
 */
export const inputWrapperTheme = tv({
  slots: {
    // (the root: label, frame, hint and errors)
    // (with the frame's default colours and radius: a class here or a `style` on the input replaces one)
    base: 'group/wrapper relative flex flex-col [--input-border:var(--color-field-border)] [--input-border-hover:var(--input-border)] [--input-border-focus:var(--color-primary-ink)] [--input-radius:var(--radius-custom)]',
    // (the layout's grid; its hover and focus reach the border and the label)
    body: 'group/field relative rounded-(--input-radius)',
    label: '',
    // (the background behind the control; the same element as `border` except in the label-inside layout)
    box: 'bg-surface',
    border: 'pointer-events-none size-full rounded-(--input-radius) border border-(--input-border) transition-[border-color] duration-200 ease-[cubic-bezier(0.4,0,0.2,1)] group-hover/field:border-(--input-border-hover) group-focus-within/field:border-(--input-border-focus)',
    prepend: 'flex size-full items-center justify-center',
    // (around the control)
    field: 'relative flex',
    // (the input tag: the input component renders it with this class)
    control: 'm-(--margin) min-h-[inherit] cursor-[inherit] rounded-(--input-radius) bg-inherit p-(--padding) text-(length:--fontSize) leading-(--lineHeight) outline-none',
    loading: '',
    append: 'flex size-full items-center justify-center',
    // (the row of buttons and text an input puts in the append: clear, copy, step, a unit)
    addon: 'flex shrink-0 items-center justify-center gap-1 px-2',
    hint: 'inline-block px-2 py-0.5 text-[0.75rem] leading-tight text-muted',
    error: 'inline-block pb-1 text-[0.75rem] text-danger-ink',
    marker: 'absolute top-1 right-2 z-15 size-2 cursor-help rounded-full bg-primary-ink',
  },
  variants: {
    layout: {
      'regular': { field: 'overflow-auto' },
      'label-inside': {
        border: 'absolute',
        field: 'h-full',
      },
      'inline': { field: 'flex-col overflow-auto' },
    },
    size: {
      xs: {},
      sm: {},
      md: {},
      lg: {},
    },
    cell: {
      true: { border: 'border-transparent bg-transparent' },
    },
    readonly: {
      true: { border: 'border-dashed', control: 'cursor-default' },
    },
    disabled: {
      true: { body: 'cursor-not-allowed opacity-80', control: 'cursor-not-allowed' },
    },
    invalid: {
      true: { border: 'border-danger group-hover/field:border-danger group-focus-within/field:border-danger' },
    },
    noBorder: {
      true: { border: 'border-0' },
    },
  },
  compoundVariants: [
    // Label inside: the field is as tall as a small one's label and value at least
    { layout: 'label-inside', size: 'xs', class: { body: 'min-h-9', field: 'min-h-9' } },
    { layout: 'label-inside', size: 'sm', class: { body: 'min-h-9', field: 'min-h-10' } },
    { layout: 'label-inside', size: 'md', class: { body: 'min-h-11', field: 'min-h-11' } },
    { layout: 'label-inside', size: 'lg', class: { body: 'min-h-13', field: 'min-h-12' } },

    // Cell: flat until hovered, the focus border and a solid background when focused, read-only reads as plain text
    { cell: true, readonly: false, disabled: false, class: { border: 'group-focus-within/field:bg-surface' } },
    {
      cell: true,
      readonly: false,
      disabled: false,
      invalid: false,
      class: { border: 'group-hover/field:border-line group-focus-within/field:border-(--input-border-focus)' },
    },
    { cell: true, invalid: true, class: { border: 'border-danger' } },
  ],
  defaultVariants: {
    layout: 'regular',
    size: 'md',
    cell: false,
    readonly: false,
    disabled: false,
    invalid: false,
  },
})

/** Classes for InputWrapper's parts, merged over `inputWrapperTheme` */
export type IInputWrapperUi = Partial<Record<keyof typeof inputWrapperTheme.slots, string>>

/** The append row of an input (clear, copy, step buttons, a unit), merged with `ui.addon` */
export function inputAddonClass(ui?: IInputWrapperUi) {
  return inputWrapperTheme().addon({ class: ui?.addon })
}
