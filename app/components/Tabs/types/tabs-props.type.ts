import type { KeepAliveProps } from 'vue'

// Types
import type { ITabsUi } from '../tabs.theme'

export type ITabsProps = {
  /**
   * Currently active tab's name
   */
  modelValue?: string | number

  /**
   * When true, the navigation will not be shown
   */
  noNav?: boolean

  /** Accessible name of the default tablist. Defaults to the localized Tabs label. */
  navigationLabel?: string

  /** Arrow keys move focus; manual mode selects with Enter/Space or a click. */
  activationMode?: 'manual' | 'automatic'

  /**
   * The props that should be passed to the KeepAlive
   *
   * NOTE: If not used, only Tab declarations with keepAlive=true are cached.
   * NOTE 2: If using `include` or `exclude`, you need to prefix the names with `Tab_`
   */
  keepAliveProps?: KeepAliveProps

  /**
   * Classes for the parts (`base`, `panels`, `header`, `navigation`, `list`, `trigger`, `panel`), merged over
   * `tabsTheme`: a class that conflicts with a default replaces it. Style the active tab with `data-[state=active]:`
   */
  ui?: ITabsUi
}
