// Types
import type { ValidationMeta } from '../../../stores/validation-reader'
import type { IInputLabelProps } from '../../InputLabel/types/input-label-props.type'
import type { IInputWrapperUi } from '../input-wrapper.theme'

export type IInputVariant = 'outlined' | 'filled' | 'cell' | 'bare'

export type IInputWrapperProps = Omit<IInputLabelProps, 'ui'> & {
  /**
   * The cursor that will be shown when hovering over the input
   */
  cursor?: 'cursor-text' | 'cursor-pointer' | 'cursor-default'

  /**
   * Whether the input is disabled
   */
  disabled?: boolean

  /**
   * Custom errors provided by the parent component
   */
  errors?: string[]

  /**
   * When true, the error container takes space (~ is relative positioned)
   * WHen false, the error container is absolute positioned
   */
  errorTakesSpace?: boolean

  /**
   * Whether the error is visible
   */
  errorVisible?: boolean

  /**
   * By default, when focusing the input, menus/dialogs that are not in the same context
   * will be hidden. We can provide the element that actually sets the context
   */
  hideUntilEl?: Element

  /**
   * The hint that will be shown below the input
   */
  hint?: string | (() => string)

  /**
   * Whether the input is loading
   */
  loading?: boolean

  /**
   * A marker in top right corner of the input to visualize *something*
   */
  marker?: { text: string, color?: string }

  /**
   * The input value
   */
  modelValue?: any

  /**
   * Whether the input has no border
   */
  noBorder?: boolean

  /**
   * By default, when focusing the input, menus/dialogs that are not in the same context will get hidden
   * When this prop is true, the floating will not be hidden
   */
  noHideFloating?: boolean

  /**
   * The original value of the input
   * Is used to compare the current value with the original value
   */
  originalValue?: any

  /**
   * When true, the input element will use `margin` instead of `padding` for
   * centering purposes
   *
   * Usage: `Selector` - when multiple rows of chips are present, the scroll
   * would work poorly with padding
   */
  preferMargin?: boolean

  /**
   * Whether the input is readonly
   */
  readonly?: boolean

  /**
   * When clicking into the input, the tooltip will be shown
   * NOTE: Currently works only for TextInput
   */
  tooltip?: string

  /**
   * Classes for the parts, merged over `inputWrapperTheme`: `base` (the root), `body`, `label`, `box`, `border`,
   * `prepend`, `field`, `control`, `loading`, `append`, `addon` (an input's row of buttons in the append), `hint`,
   * `error`, `marker`. One that conflicts with a default replaces it (`{ box: 'bg-transparent' }` drops
   * `bg-surface`). The border colours and radius are the variables `--input-border`, `--input-border-hover`,
   * `--input-border-focus` and `--input-radius`: set them with a class in `ui.base` or a `style` on the input
   */
  ui?: IInputWrapperUi

  /**
   * The input's appearance
   *
   * - `outlined`: the bordered form field
   * - `filled`: a rounded tinted box without a visible border at rest; focus draws the primary border and halo,
   *   and errors draw the danger border
   * - `cell`: a flat control for tables and dense rows. No border until hover, the primary border and a solid
   *   background on focus, errors float instead of taking space, read-only looks like plain text. Inputs commit their
   *   value on blur or Enter (`emitOnBlur`), Escape restores the stored value, and they leave out decorations such as
   *   the copy and step buttons. Pair it with `size="xs"` for the 28 px row height.
   * - `bare`: a chromeless embedded control (search bars, inline editors) with no border, ring, or background
   */
  variant?: IInputVariant

  /**
   * Validation object
   */
  validation?: Pick<ValidationMeta, 'path' | 'isRequired' | 'messages' | 'isValidationVisible'>

  /**
   * Schema field path. Errors appear after validation and update as the model changes.
   *
   * It can be a string (path) to the validation node
   * or an object with the `path` and `scope`
   */
  validationPath?:
    | string
    | {
      path: string
      scope?: string
    }
}
