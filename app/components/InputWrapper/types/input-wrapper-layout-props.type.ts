// Types
import type { IInputWrapperUi } from '../input-wrapper.theme'

/** What InputWrapper hands its layout (Regular, Inside, Inline): the merged class of each part, and the label */
export type IInputWrapperLayoutProps = {
  /**
   * The classes of the parts, already merged over the theme
   */
  ui: Required<Omit<IInputWrapperUi, 'base' | 'body' | 'addon'>>

  /**
   * The field has a label
   */
  hasLabel?: boolean
}
