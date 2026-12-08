// Types
import type { IValueFormatterProps } from '../../ValueFormatter/types/value-formatter-props.type'
import type { NavigationTarget } from '../../../types/navigation-target.type'
import type { IMiniCardUi } from '../mini-card.theme'

import type { NavigateToOptions } from '#layers/utilities/app/types/navigate-to.type'

export type IMiniCardProps = Omit<IValueFormatterProps, 'ui'> & {
  /**
   * The label of the card
   */
  label: string | number | (() => string | number)

  /**
   * The icon of the card
   */
  icon?: string

  /**
   * Whether the value should be bold or not
   */
  noBold?: boolean

  /**
   * The link we want to redirect to
   */
  to?: NavigationTarget | ((payload: { value: any, parsedValue: any, label?: string }) => NavigationTarget | undefined)

  /**
   * Navigation and native anchor options
   */
  navigateToOptions?: NavigateToOptions

  /**
   * The link we want to redirect to previous value
   */
  toPreviousValue?: NavigationTarget

  /**
   * The previous value of the field used to compare with current value
   */
  previousValue?: any

  /**
   * The original value of the field used to compare with current value
   * (any type, like `value`: a number field's original value is a number)
   */
  originalValue?: any

  /**
   * Classes for the parts, merged over `miniCardTheme`: `base` (the root), `iconContainer`, `icon`, `content`,
   * `label`, `value`, `previousValue`. One that conflicts with a default replaces it. A part given here replaces that
   * part's class from the app config (`miniCard.props.ui`)
   */
  ui?: IMiniCardUi
}
