import type { FloatingTarget } from '../../../composables/useFloatingUIUtils'
import type { CSSProperties } from 'vue'
import type { PopupOffset, PopupPlacement } from '../../../composables/usePopupPosition'

// Types
import type { IElementMovementProps } from '../../ElementMovement/types/element-movement-props.type'

// Constants
import type { IMenuUi } from '../menu.theme'

export type IMenuProps = {
  /**
   * Function we can inject before the hide event
   * Should return whether the hide event should go through or not (boolean)
   */
  beforeHideFnc?: () => boolean | Promise<boolean>

  /**
   * When true, the `Menu` will not try to choose best placement, it will just
   * position itself on top of the reference element
   */
  cover?: boolean

  /**
   * When true, the `Menu` content will not have any padding (unless forced via `ui.contentClass` and using `important`)
   */
  dense?: boolean

  /**
   * When true, the `Menu` will try to fit the width of the reference element
   *
   * NOTE: Difference between `fit` and `matchWidth` is that `fit` will try to fit the
   * width of the reference element but it can go over it, while `matchWidth` will
   * try to match the width of the reference element exactly
   */
  fit?: boolean

  /**
   * Selectors of the elements that should not trigger the hide event
   */
  ignoreClickOutside?: string[]

  /**
   * When true, the `Menu` needs to be controller via v-model or exposed methods
   */
  manual?: boolean

  /**
   * When true, the `Menu` will try to match the height of the
   * reference element exactly
   */
  matchHeight?: boolean

  /**
   * When true, the `Menu` will try to match the width of the reference element exactly
   *
   * NOTE: Difference between `fit` and `matchWidth` is that `fit` will try to fit the
   * width of the reference element but it can go over it, while `matchWidth` will
   * try to match the width of the reference element exactly
   */
  matchWidth?: boolean

  /**
   * The maximum height for the menu content (including title!)
   */
  maxHeight?: number | string

  /**
   * Model value
   */
  modelValue?: boolean

  /**
   * When true, the `Menu` will not have an arrow
   */
  noArrow?: boolean

  /**
   * When true, the bounce animation will not be shown
   */
  noBounce?: boolean

  /**
   * When true, the `Menu` will not have a close button
   */
  noClose?: boolean

  /**
   * When true, the `Menu` position will not be automatically updated
   */
  noMove?: boolean

  /**
   * When true, the `Menu` will not "uplift" the reference element
   *
   * Uplifting = highlighting the reference element
   * NOTE: When overlay is used, the reference element is always uplifted
   */
  noUplift?: boolean

  /**
   * When true, the `Menu` will not have an overlay/backdrop
   */
  noOverlay?: boolean

  /**
   * When true, the `Menu` will not have a transition
   */
  noTransition?: boolean

  /**
   * The gap from the reference in pixels, or `{ mainAxis, crossAxis }`
   */
  offset?: PopupOffset

  /**
   * When true, the `Menu` will not be closable by clicking outside of it
   * -> either ESC or the `CLOSE` button will be the only way to close it
   */
  persistent?: boolean

  /**
   * Where the `Menu` opens; it flips to the other side when there isn't room
   */
  placement?: PopupPlacement

  /**
   * Placements to try, in order, when neither side of `placement` has room (a tooltip beside a full-width
   * field goes under it instead of over it)
   */
  fallbackPlacements?: PopupPlacement[]

  /**
   * The reference element that the `Menu` is attached to
   */
  referenceTarget?: FloatingTarget

  /**
   * Element that triggers the Floating UI
   */
  target?: FloatingTarget

  /**
   * Title of the menu
   */
  title?: string | number | false | (() => string | number | false | undefined)

  /**
   * The duration of show/hide transition the menu
   */
  transitionDuration?: number

  /**
   * The transition class
   */
  transitionClass?: string

  /**
   * The trigger event
   */
  trigger?: 'click' | 'contextmenu'

  /**
   * The position of the `Menu` when it is virtual
   *
   * You can set `x` and `y` to `null` or `undefined` to let the `Menu` calculate the position
   */
  virtualDimensions?: {
    x?: number | null
    y?: number | null
    w?: number | null
    h?: number | null
  }

  /**
   * Configuration for the virtual movement and resizing
   */
  virtualConfig?: {
    /**
     * When true, the `referenceTarget` will use the last position the user clicked
     */
    enabled?: boolean

    /**
     * Limits for the movement and resizing
     */
    limits?: IElementMovementProps['limits']

    /**
     * When true, the `Menu` will be movable
     */
    movable?: boolean

    /**
     * When true, the `Menu` will be resizable
     */
    resizable?: boolean
  }

  /**
   * Classes for the Menu's parts, merged over `menuTheme`
   */
  ui?: IMenuUi
}
