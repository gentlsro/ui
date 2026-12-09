import type { FloatingTarget } from '../../../composables/useFloatingUIUtils'

import type { PopupOffset, PopupPlacement } from '../../../composables/usePopupPosition'

// Theme
import type { ITooltipUi } from '../tooltip.theme'

export type ITooltipProps = {
  /**
   * The tooltip content
   */
  content?: {
    /**
     * The tooltip title
     */
    title?: string

    /**
     * The tooltip description
     */
    description?: string
  }

  /**
   * The tooltip delay in milliseconds => [showDelay, hideDelay]
   */
  delay?: [number, number]

  /*
   * Whether the tooltip is open by manually providing the `modelValue`
   */
  manual?: boolean

  /**
   * The pointer interaction used to open and close the tooltip
   */
  mode?: 'hover' | 'click'

  /**
   * The tooltip model value
   */
  modelValue?: boolean

  /**
   * When true, the `Menu` will not have an arrow
   */
  noArrow?: boolean

  /**
   * When true, the font style will be reset
   *
   * Usage: when using tooltip inside a `Btn`, the font style would inherit the boldness
   * and other stuff that we don't want in tooltip
   */
  noInheritFontStyle?: boolean

  /**
   * The gap from the trigger in pixels, or `{ mainAxis, crossAxis }`
   */
  offset?: PopupOffset

  /**
   * Where the bubble opens; it flips to the other side when there isn't room
   */
  placement?: PopupPlacement

  /**
   * What the tooltip opens from and points at, when it has no `#trigger`: a DOM element, selector, getter, or
   * component exposing `element`
   */
  referenceTarget?: FloatingTarget

  /**
   * Classes for the bubble's parts, merged over `tooltipTheme`
   */
  ui?: ITooltipUi
}
