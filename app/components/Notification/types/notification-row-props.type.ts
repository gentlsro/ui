// Types
import type { INotification } from './notification.type'

// Theme
import type { INotificationRowUi } from '../notification.theme'

export type INotificationRowProps = {
  /**
   * The notification data to display
   */
  notification: INotification

  /**
   * Whether the close button is hidden
   */
  noClose?: boolean

  /**
   * Classes for the notification's parts, merged over `notificationRowTheme`
   */
  ui?: INotificationRowUi
}
