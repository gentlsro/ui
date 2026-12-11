import { tv } from '../../theme/tv'

/**
 * The Tabs look; the `ui` prop merges over these slots. Each tab (`trigger`) carries `data-state="active"` or
 * `"inactive"`, its panel the same on the `tab` wrapper, so the active look is a `data-[state=active]:` class.
 *
 * `variant` picks the tab strip:
 * - `underline` (default): quiet labels on a hairline, the active one marked by a 2px `primary-ink` bar
 * - `segmented`: a recessed track with the active tab raised on it, for switching views of the same content
 * - `pills`: free-standing tabs, the active one filled with the `selected` tint
 */
export const tabsTheme = tv({
  slots: {
    base: 'flex flex-col',
    // (the declarations' wrapper, before the navigation in the DOM until mount, so SSR registers them first)
    panels: '',
    // (the navigation's wrapper: first on screen in either DOM order)
    header: 'order-first',
    // (the `HorizontalScroller` around the tablist)
    navigation: 'shrink-0',
    list: 'flex items-center',
    // (the inset ring: the scroller clips an outside one)
    trigger: 'shrink-0 whitespace-nowrap text-muted outline-none transition-[color,background-color,box-shadow] duration-150 hover:text-ink focus-visible:focus-ring-inset data-[state=active]:text-ink disabled:bg-transparent data-disabled:hover:text-muted',
    // (each declaration's wrapper, the `tabpanel`: focusable, so it shows a ring)
    tab: 'rounded-custom outline-none focus-visible:focus-ring',
    // (the active tab's content)
    panel: 'size-full',
  },
  variants: {
    variant: {
      underline: {
        base: 'gap-4',
        list: 'gap-1 border-b border-line',
        trigger: 'rounded-md after:pointer-events-none after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:rounded-full after:bg-primary-ink after:opacity-0 after:transition-opacity after:duration-150 data-[state=active]:after:opacity-100',
      },
      segmented: {
        base: 'gap-3',
        list: 'w-fit gap-0.5 rounded-lg border border-line-soft bg-recessed p-0.5',
        trigger: 'rounded-md data-[state=active]:bg-raised data-[state=active]:shadow-sm data-[state=active]:ring-1 data-[state=active]:ring-raised-ring',
      },
      pills: {
        base: 'gap-3',
        list: 'gap-1',
        trigger: 'rounded-md hover:bg-hover data-[state=active]:bg-selected data-[state=active]:text-primary-ink data-disabled:hover:bg-transparent',
      },
    },
  },
  defaultVariants: { variant: 'underline' },
})

export type TabsVariant = keyof typeof tabsTheme.variants.variant

/** The tab height: the Btn size each tab renders with */
export type TabsSize = 'sm' | 'md'

/** Classes for the Tabs' parts, merged over `tabsTheme` */
export type ITabsUi = Partial<Record<keyof typeof tabsTheme.slots, string>>

/** The Tabs' parts with the `ui` classes merged in, as the parts and the `#navigation` slot use them */
export function getTabsUi(own?: ITabsUi, variants?: { variant?: TabsVariant }) {
  const theme = tabsTheme({ variant: variants?.variant })

  return {
    base: theme.base({ class: own?.base }),
    panels: theme.panels({ class: own?.panels }),
    header: theme.header({ class: own?.header }),
    navigation: theme.navigation({ class: own?.navigation }),
    list: theme.list({ class: own?.list }),
    trigger: theme.trigger({ class: own?.trigger }),
    tab: theme.tab({ class: own?.tab }),
    panel: theme.panel({ class: own?.panel }),
  }
}
