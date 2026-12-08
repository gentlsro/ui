// Types
import type { IStepperUi } from '../stepper.theme'

export type IStepperProps = {
  /**
   * The icon shown in the indicator of a completed step
   */
  completedIcon?: string

  /**
   * Whether all steps are disabled
   */
  disabled?: boolean

  /**
   * The icon shown in the indicator of a step in an error state
   */
  errorIcon?: string

  /**
   * Where the step's label and description are placed in relation to the indicator
   *
   * NOTE: Only applies to the `horizontal` orientation
   *
   * @default 'end'
   */
  labelPlacement?: 'end' | 'bottom'

  /**
   * When true, steps after the furthest reached one cannot be selected by clicking on them,
   * the user has to move forward using the exposed `next` method
   */
  linear?: boolean

  /**
   * Currently active step's name
   *
   * NOTE: When not provided, the first step is active
   */
  modelValue?: string

  /**
   * The orientation of the `Stepper`
   *
   * NOTE: In the `vertical` orientation, the content is rendered next to the navigation
   *
   * @default 'horizontal'
   */
  orientation?: 'horizontal' | 'vertical'

  /**
   * The size of the `Stepper`
   *
   * @default 'md'
   */
  size?: 'xs' | 'sm' | 'md' | 'lg'

  /**
   * Classes for the parts (`base`, `navigation`, `item`, `trigger`, `indicator`, `icon`, `separator`, `text`,
   * `label`, `description`, `panels`, `step`), merged over `stepperTheme`: a class that conflicts with a default
   * replaces it
   *
   * NOTE: Style a step's state with `data-[state=active]:` (`completed`, `error`, `upcoming`) and `data-disabled:`;
   * the item, trigger, indicator, label and description carry them
   */
  ui?: IStepperUi
}
