// Types
import type { IPageWrapperUi } from '../page-wrapper.theme'
import type { IPageTitleProps } from './page-title-props.type'

export type IPageWrapperProps = {
  /**
   * Whether the breadcrumbs should be shown
   */
  breadcrumbs?: boolean

  /**
   * If true, Loading component will be shown instead of the page content
   */
  loading?: boolean

  /**
   * When true, the page content will be moved (via `transform`) to the right
   * instead of being under the sidebar
   */
  moveContent?: boolean

  /**
   * If true, the page will include margin-top corresponding to the navigation height
   *
   * @default true
   */
  pad?: boolean

  /**
   * The props that should be passed to the PageTitle
   */
  pageTitleProps?: Partial<IPageTitleProps>

  /**
   * Classes for the parts (`base`, `content`, `loading`), merged over `pageWrapperTheme`: a class that conflicts with
   * a default replaces it
   */
  ui?: IPageWrapperUi
}
