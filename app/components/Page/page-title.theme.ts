// @unocss-include
import { tv } from '../../theme/tv'

/** The PageTitle look; the `ui` prop merges over these slots */
export const pageTitleTheme = tv({
  slots: {
    base: 'ml-2 mb-2 flex max-w-5xl flex-col gap-6 py-4',
    // (the row with the `left` slot, the title and the `right` slot)
    header: 'flex gap-2',
    title: 'mb-0 grow font-bold',
  },
})

/** Classes for the PageTitle's parts, merged over `pageTitleTheme` */
export type IPageTitleUi = Partial<Record<keyof typeof pageTitleTheme.slots, string>>
