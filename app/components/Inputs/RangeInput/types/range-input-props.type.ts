import type { NumberFormat } from '@ui-sdk/core/slider'

// Theme
import type { IRangeInputUi } from '../range-input.theme'

/** A tick under the track: a value, or a value with its own label */
export type IRangeInputMark = number | { value: number, label?: string }

export type IRangeInputProps = {
  /**
   * The value: a number for one thumb, or an array with one number per thumb (`[20, 80]` for an interval). `null` or
   * `undefined` shows the thumb at the midpoint without emitting anything until the user moves it
   */
  modelValue?: number | number[] | null

  /**
   * The lowest value
   * @default 0
   */
  min?: number

  /**
   * The highest value. When the steps from `min` don't land on it, the highest step below it is the end
   * @default 100
   */
  max?: number

  /**
   * How far one step moves, counted from `min`
   * @default 1
   */
  step?: number

  /**
   * How far Page Up, Page Down and Shift with an arrow key move
   * @default 10 steps
   */
  largeStep?: number

  /**
   * How many steps apart neighbouring thumbs of an interval stay. Thumbs never pass each other
   * @default 0
   */
  minStepsBetweenThumbs?: number

  /**
   * The axis. A vertical slider has its minimum at the bottom; give it a height (`ui.base`, default `h-40`)
   * @default 'horizontal'
   */
  orientation?: 'horizontal' | 'vertical'

  /**
   * Shown above the track, next to the value. It names the thumb (or the group of an interval's thumbs)
   */
  label?: string

  /**
   * Whether the formatted value shows in the header, opposite the label
   * @default true when `label` is set
   */
  showValue?: boolean

  /**
   * Accessible names of an interval's thumbs, in order (`['Minimum', 'Maximum']`)
   */
  thumbLabels?: string[]

  /**
   * When the value bubble above a thumb shows: `active` while the thumb is dragged, hovered or focused, `always`, or
   * `never`
   * @default 'active'
   */
  bubble?: 'active' | 'always' | 'never'

  /**
   * Ticks under the track: `true` puts one on every step (when there are at most 50), an array puts them on the given
   * values. A mark with a `label` shows the label, a plain number shows nothing under its tick unless `markLabels`
   */
  marks?: boolean | IRangeInputMark[]

  /**
   * Whether ticks without their own label show their formatted value
   * @default false
   */
  markLabels?: boolean

  /**
   * How values read in the header, the bubble, mark labels and for screen readers: `Intl.NumberFormat` options
   * (`{ style: 'percent' }`) or a function of the value
   */
  format?: NumberFormat

  /**
   * Whether the RangeInput is disabled: it can't be focused or moved, and isn't submitted
   */
  disabled?: boolean

  /**
   * Whether the RangeInput is read-only: it stays focusable and submitted, but can't be moved
   */
  readonly?: boolean

  /**
   * Marks it required (`data-required`). A slider always has a value, so it never blocks a form
   */
  required?: boolean

  /**
   * The name it submits under in a form: the number, or an interval as `"start/end"`
   */
  name?: string

  /**
   * The id of a form to belong to, when it isn't inside that form
   */
  form?: string

  /**
   * The size: the track, the thumbs and the header text
   * @default 'md'
   */
  size?: 'sm' | 'md' | 'lg'

  /**
   * Classes for the parts, merged over `rangeInputTheme`: `base` (the root), `header`, `label`, `value`, `control`
   * (where presses land), `track`, `indicator` (the filled part), `thumb`, `bubble`, `marks`, `mark`, `tick` and
   * `markLabel`. One that conflicts with a default replaces it. A part given here replaces that part's class from the
   * app config (`rangeInput.props.ui`)
   */
  ui?: IRangeInputUi
}
