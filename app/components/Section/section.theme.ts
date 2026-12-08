// @unocss-include
import { tv } from '../../theme/tv'

/**
 * The Section look. The `ui` prop merges over these slots: a class that conflicts with a default replaces it. With
 * `fieldset`, the root is a `<fieldset>` and the title sits in its `<legend>` (the `legend` slot), floated so it lays
 * out as a plain flex item instead of on the fieldset's border
 */
export const sectionTheme = tv({
  slots: {
    base: 'relative flex flex-col',
    legend: 'float-left w-full p-0',
    title: 'relative mb-0 pb-0.5 font-semibold',
    subtitle: 'text-sm font-normal',
    content: '',
    loading: 'absolute! inset-0 rounded-custom',
  },
  variants: {
    // Important, as before: dense beats a padding class on the instance
    dense: { true: { base: 'p-0!' } },
    fieldset: { true: { base: 'm-0 min-w-0 border-0 p-0' } },
  },
  defaultVariants: { dense: false, fieldset: false },
})

/** Classes for the Section's parts, merged over `sectionTheme` */
export type ISectionUi = Partial<Record<keyof typeof sectionTheme.slots, string>>
