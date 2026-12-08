// Types
import type { IPageTitleUi } from '../page-title.theme'

export type IPageTitleProps = {
  /**
   * The page title
   */
  title?: string | (() => string)

  /**
   * Classes for the parts (`base`, `header`, `title`), merged over `pageTitleTheme`: a class that conflicts with a
   * default replaces it
   */
  ui?: IPageTitleUi
}
