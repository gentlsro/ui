// Types
import type { IAnchoredMenuBtnUi } from '../anchored-menu-btn.theme'
import type { IBtnProps } from '../../Button/types/btn-props.type'
import type { IMenuProxyProps } from '../../MenuProxy/types/menu-proxy-props.type'

export type AnchoredMenuBtnPlacement = 'bottom-start' | 'bottom-end' | 'top-start' | 'top-end'

export type IAnchoredMenuBtnProps = {
  /**
   * The corner of the menu the button stays in. `bottom-*` opens downwards
   * with the button in the top row, `top-*` upwards with it in the bottom row.
   * A preference: the menu opens on the other side when there isn't room, and
   * at the other end when it would run past the viewport
   */
  placement?: AnchoredMenuBtnPlacement

  /**
   * Size of the button; the menu measures the rendered button, so `auto` and
   * labeled buttons work too
   */
  size?: IBtnProps['size']

  /**
   * Props of the button (icon, label, tooltip, loading, ...), bound with its
   * attributes. The copy in the menu gets the same ones, without the tooltip
   */
  btnProps?: IBtnProps & { 'class'?: ClassType, 'data-testid'?: string, 'aria-label'?: string }

  /**
   * Props of the menu (`breakpoint`, `persistent`, a width in `ui.base`, ...).
   * Its position is the component's: `placement`, `offset` and `cover` are ignored
   */
  menuProps?: Partial<IMenuProxyProps> & Record<string, unknown>

  /**
   * Title shown next to the button in the menu, and the dialog's title on
   * small screens
   */
  title?: string

  /**
   * Hides the button while the menu shows something that replaces it, such as
   * a back button in the `header-start` slot
   */
  btnHidden?: boolean

  /**
   * Hides the close button in the menu
   */
  noClose?: boolean

  /**
   * Opens the menu at once instead of growing it out of the button. It never
   * grows when the user prefers reduced motion
   */
  noTransition?: boolean

  /**
   * Classes for the panel's parts, merged over `anchoredMenuBtnTheme`: `base`
   * (inside the menu), `row`, `anchor` (the button's place), `title`, `close`
   * and `body` (the default slot). Size the menu itself with `menuProps.ui`
   */
  ui?: IAnchoredMenuBtnUi
}
