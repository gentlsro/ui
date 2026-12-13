import type { AllowedComponentProps, CSSProperties } from 'vue'

// Types
import type { NavigationTarget } from '../../../types/navigation-target.type'
import type { IBtnProps } from '../../Button/types/btn-props.type'
import type { IMenuConfirmationProps } from '../../MenuConfirmation/types/menu-confirmation-props.type'
import type { CrudAction } from './crud-action.type'

// Theme
import type { ICrudBtnsUi, ICrudEditBtnUi } from '../crud.theme'

export type ICrudBtnProps = {
  /**
   * The props to pass to the button
   */
  btnProps?: Partial<IBtnProps> & AllowedComponentProps

  /**
   * Whether the button is disabled
   *
   * (Duplicate of the `btnProps.disabled` prop, but easier to use)
   */
  disabled?: IBtnProps['disabled']

  /**
   * The label of the button
   *
   * (Duplicate of the `btnProps.label` prop, but easier to use)
   */
  label?: IBtnProps['label']

  /**
   * Whether the button is loading
   *
   * (Duplicate of the `btnProps.loading` prop, but easier to use)
   */
  loading?: IBtnProps['loading']

  /**
   * When true, the label will not be shown
   */
  noLabel?: boolean
}

export type ICrudConfirmationProps = ICrudBtnProps & {
  /** Run immediately without opening the confirmation. */
  noConfirm?: boolean
  /** Overrides the localized question shown under the action icon. */
  confirmationText?: string
  /** Panel and confirm button overrides. */
  menuProps?: IMenuConfirmationProps & { class?: ClassType, style?: CSSProperties }
}

export type ICrudBtnsProps = {
  /**
   * Which actions to show
   */
  actions?: Partial<Record<CrudAction, boolean>> | true

  /**
   * Custom navigation target for the Add button. Pass `false` to render it as an
   * action button that emits `add` instead of navigating to `${route.path}/create`.
   */
  addTo?: NavigationTarget | false

  /**
   * The props to pass to the button
   */
  btnProps?: Partial<IBtnProps> & AllowedComponentProps

  /**
   * Whether to show labels
   */
  labels?: boolean

  /**
   * Whether the buttons are loading
   */
  loading?: boolean

  /**
   * Position of button confirmation
   */
  btnConfirmationPosition?: 'left' | 'right' | 'top' | 'bottom'

  /**
   * Classes for the parts (`base`), merged over the theme: a class that conflicts with a default replaces it
   */
  ui?: ICrudBtnsUi
}

export type ICrudEditBtnProps = {
  /**
   * Whether the button is disabled
   */
  disabled?: boolean

  /**
   * Whether editing mode is enabled
   */
  editing?: boolean

  /**
   * The props to pass to the button
   */
  btnProps?: IBtnProps & AllowedComponentProps

  /**
   * Classes for the parts (`base`: the cover, `btn`: the Edit button, `icon`), merged over the theme
   */
  ui?: ICrudEditBtnUi
}
