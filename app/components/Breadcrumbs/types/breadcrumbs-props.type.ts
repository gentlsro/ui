// Types
import type { IBreadcrumbsUi } from '../breadcrumbs.theme'
import type { IBreadcrumb } from './breadcrumb.type'

export type IBreadcrumbsProps = {
  /**
   * Path to the home page
   */
  homePath?: string | (() => string)

  /**
   * Breadcrumbs
   *
   * NOTE: These will take priority over `useBreadcrumbs`
   */
  breadcrumbs?: IBreadcrumb[]

  /**
   * Classes for the parts (`base`, `nav`, `list`, `item`, `separator`, `link`), merged over `breadcrumbsTheme`: a
   * class that conflicts with a default replaces it
   */
  ui?: IBreadcrumbsUi
}
