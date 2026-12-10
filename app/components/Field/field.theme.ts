import { tv } from '../../theme/tv'

/**
 * What Field adds to the input shell (`inputWrapperTheme`): a box as tall as the size's input, and its placeholder,
 * drawn over the empty content. Field's `ui` is InputWrapper's: these merge under its `field` and `control`
 */
export const fieldTheme = tv({
  slots: {
    field: '',
    control: 'w-full',
  },
  variants: {
    size: {
      xs: { field: 'min-h-7' },
      sm: { field: 'min-h-8' },
      md: { field: 'min-h-9' },
      lg: { field: 'min-h-11' },
    },
    placeholder: {
      true: {
        control: 'relative after:pointer-events-none after:absolute after:inset-0 after:flex after:items-center after:p-[inherit] after:text-[length:inherit] after:leading-[inherit] after:text-faint after:content-[attr(data-placeholder)]',
      },
    },
    filled: {
      true: {
        control: 'after:text-subtle',
      },
    },
  },
  defaultVariants: { size: 'md', placeholder: false, filled: false },
})
