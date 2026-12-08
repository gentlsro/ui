// @unocss-include
import { tv } from '../../theme/tv'

/**
 * The Heading look. `highlighted` draws a short accent line under the text (the component's CSS, keyed on
 * `data-highlighted`); a `filled` heading has more room and no line. The `ui` prop merges over these slots: a class
 * that conflicts with a default replaces it (`:ui="{ base: 'px-0' }"`)
 */
export const headingTheme = tv({
  slots: {
    base: 'relative flex items-center rounded-custom px-2',
  },
  variants: {
    filled: { true: { base: 'px-4' } },
  },
  defaultVariants: { filled: false },
})

export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6

/** Classes for the Heading's parts, merged over `headingTheme` */
export type IHeadingUi = Partial<Record<keyof typeof headingTheme.slots, string>>
