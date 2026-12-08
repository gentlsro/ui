// Theme
import type { INotificationsUi } from '../notification.theme'

export type INotificationsProps = {
  /**
   * Placement of the notifications container
   */
  placement?:
    | 'top-left'
    | 'top'
    | 'top-right'
    | 'left'
    | 'right'
    | 'bottom-left'
    | 'bottom'
    | 'bottom-right'

  /**
   * Classes for the host, merged over `notificationsTheme`
   */
  ui?: INotificationsUi
}
