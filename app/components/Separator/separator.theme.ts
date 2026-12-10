import { tv } from '../../theme/tv'

/**
 * The Separator look: one line, drawn as the root's bottom (horizontal) or right (vertical) border. The `ui` prop
 * merges over these slots: a class that conflicts with a default replaces it (`:ui="{ base: 'border-primary-ink' }"`)
 */
export const separatorTheme = tv({
  slots: {
    base: 'relative flex items-center justify-center rounded-full border-line',
  },
  variants: {
    vertical: {
      false: { base: 'w-full border-b leading-0' },
      true: { base: 'border-r' },
    },
    labeled: { true: {} },
    spaced: { true: {} },
    inset: { true: {} },
  },
  compoundVariants: [
    {
      vertical: false,
      labeled: true,
      class: {
        base: "border-b-0 leading-normal before:content-[''] before:h-px before:flex-1 before:border-b before:border-inherit after:content-[''] after:h-px after:flex-1 after:border-b after:border-inherit",
      },
    },
    { vertical: false, spaced: true, class: { base: 'mb-0.5 pb-0.5' } },
    { vertical: false, inset: true, class: { base: 'mx-2 w-[calc(100%-1rem)]' } },
    { vertical: true, spaced: true, class: { base: 'mr-0.5 pr-0.5' } },
    { vertical: true, inset: true, class: { base: 'my-1' } },
  ],
  defaultVariants: { vertical: false, labeled: false, spaced: false, inset: false },
})

/** Classes for the Separator's parts, merged over `separatorTheme` */
export type ISeparatorUi = Partial<Record<keyof typeof separatorTheme.slots, string>>
