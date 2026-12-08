// @unocss-include
import { tv } from '../../theme/tv'

/**
 * The Tabs look; the `ui` prop merges over these slots. Each tab (`trigger`) carries `data-state="active"` or
 * `"inactive"`, its panel the same on the `tab` wrapper, so the active look is a `data-[state=active]:` class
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
    list: 'flex gap-1',
    trigger: 'data-[state=active]:bg-primary data-[state=active]:text-on-primary data-[state=inactive]:text-subtle',
    // (the active tab's content)
    panel: 'size-full rounded-b-custom',
  },
})

/** Classes for the Tabs' parts, merged over `tabsTheme` */
export type ITabsUi = Partial<Record<keyof typeof tabsTheme.slots, string>>

/** The Tabs' parts with the `ui` classes merged in, as the parts and the `#navigation` slot use them */
export function getTabsUi(own?: ITabsUi) {
  const theme = tabsTheme()

  return {
    base: theme.base({ class: own?.base }),
    panels: theme.panels({ class: own?.panels }),
    header: theme.header({ class: own?.header }),
    navigation: theme.navigation({ class: own?.navigation }),
    list: theme.list({ class: own?.list }),
    trigger: theme.trigger({ class: own?.trigger }),
    panel: theme.panel({ class: own?.panel }),
  }
}
