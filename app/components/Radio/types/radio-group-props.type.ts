// Types
import type { IRadioProps } from './radio-props.type'

export type IRadioGroupProps = Pick<IRadioProps, 'color' | 'comparatorFn' | 'disabled' | 'size'> & {
  /**
   * The group's accessible name, when no visible label names it (`aria-labelledby` on the component works too)
   */
  label?: string

  /**
   * The selected value: the Radio whose `val` matches it is checked
   */
  modelValue?: any

  /**
   * The name of the hidden inputs, which native forms submit. A generated one by default
   */
  name?: string

  /**
   * The direction the arrow keys follow, also the layout: a column, or a wrapping row
   * @default 'vertical'
   */
  orientation?: 'vertical' | 'horizontal'
}
