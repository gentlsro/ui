// Types
import type { IKeyboardShortcutUi } from '../keyboard-shortcut.theme'

export type IKeyboardShortcutProps = {
  /**
   * The shortcut in ui-sdk syntax (`'mod+shift+k'`, `'enter'`); `mod` is Command on Apple and Ctrl elsewhere (as
   * `withCtrl`). The key shows as ui-sdk formats it (`↩` on Apple, `Enter` elsewhere). Adds to the `with*` props;
   * `char` replaces its key.
   */
  shortcut?: string

  /**
   * The key's character or label (`'K'`)
   */
  char?: string

  /**
   * Icon classes shown in the key's keycap (a mouse click…)
   */
  icon?: ClassType

  /**
   * Shows the hint whatever the `keyboardShortcuts` UI state and the last pointer
   */
  forceVisibility?: boolean

  /**
   * Shows Control, or Command on Apple
   */
  withCtrl?: boolean

  /**
   * Shows Alt, or Option on Apple
   */
  withAlt?: boolean

  /**
   * Shows Shift
   */
  withShift?: boolean

  /**
   * Leaves out the `+` between the modifiers and the key
   */
  noPlus?: boolean

  /**
   * Classes merged over the theme's slots (`base`, `key`, `separator`, `icon`); also set in the config
   * (`keyboardShortcut.props.ui`)
   */
  ui?: IKeyboardShortcutUi
}
