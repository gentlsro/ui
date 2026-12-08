// @unocss-include
import { tv } from '../../theme/tv'

/** The KeyboardShortcut look; the `ui` prop merges over these slots */
export const keyboardShortcutTheme = tv({
  slots: {
    base: 'inline-flex items-center gap-1 font-mono text-xs leading-none text-subtle select-none',
    key: 'inline-flex min-h-4.5 min-w-4.5 items-center justify-center rounded border border-line bg-surface px-0.5 text-[0.75rem] text-ink',
    separator: 'text-subtle',
    icon: 'size-3.5 shrink-0',
  },
})

/** Classes for the KeyboardShortcut's parts, merged over `keyboardShortcutTheme` */
export type IKeyboardShortcutUi = Partial<Record<keyof typeof keyboardShortcutTheme.slots, string>>
