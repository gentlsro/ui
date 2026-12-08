// @unocss-include
import { tv } from '../../theme/tv'

/**
 * The MiniCard look: an optional icon beside a small label over the formatted value (and the previous value, when
 * given). The `ui` prop merges over these slots: a class that conflicts with a default replaces it
 * (`:ui="{ value: 'text-lg' }"`)
 */
export const miniCardTheme = tv({
  slots: {
    base: 'flex gap-3 rounded-custom px-2 py-1.5',
    iconContainer: 'mt-0.5 shrink-0',
    icon: 'mt-1 size-5',
    content: 'flex w-full flex-col leading-4.5',
    label: 'pb-1 text-[0.75rem] leading-5 tracking-wide text-muted',
    value: 'text-[0.875rem] wrap-break-word text-wrap whitespace-pre-line',
    // (the history colour of changed values)
    previousValue: 'text-[1rem] wrap-break-word whitespace-pre-line text-purple-500 dark:text-purple-600',
  },
  variants: {
    bold: { true: { value: 'font-semibold', previousValue: 'font-semibold' } },
    modified: { true: { value: 'rounded-custom pl-1' } },
  },
  defaultVariants: { bold: true, modified: false },
})

/** Classes for the MiniCard's parts, merged over `miniCardTheme` */
export type IMiniCardUi = Partial<Record<keyof typeof miniCardTheme.slots, string>>
