import { tv } from '../../theme/tv'

/**
 * The Breadcrumbs look; the `ui` prop merges over these slots. The current page's crumb carries
 * `aria-current="page"`, the separators are hidden from assistive tech
 */
export const breadcrumbsTheme = tv({
  slots: {
    base: 'flex items-center gap-1',
    // (the `nav` landmark around the list and the `append` slot)
    nav: 'flex min-w-0 flex-1 items-center gap-x-1 text-sm max-lg:my-[2px] [.main-bar_&]:mt-0',
    // (`p-0`: the reset's list indent would push the first crumb in)
    list: 'flex shrink-0 items-center gap-0.5 p-0',
    item: 'flex shrink-0 items-center gap-0.5',
    separator: 'size-3.5 shrink-0 text-subtle',
    // (the crumb's Btn: its own scoped colour and `sm` padding would win without `!`. Its label a pixel lower: the 14px
    // home icon hangs below the shorter capitals' baseline, so centred text reads high beside it)
    link: 'shrink-0 px-1.5! text-ink! [&_[data-slot=label]]:translate-y-px',
  },
})

/** Classes for the Breadcrumbs' parts, merged over `breadcrumbsTheme` */
export type IBreadcrumbsUi = Partial<Record<keyof typeof breadcrumbsTheme.slots, string>>
