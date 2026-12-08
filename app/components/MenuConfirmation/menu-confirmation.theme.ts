// @unocss-include
import { tv } from '../../theme/tv'

/**
 * The MenuConfirmation's own parts. The panel itself is themed by `menuTheme` / `dialogTheme` (its `ui` map reaches
 * the MenuProxy)
 */
export const menuConfirmationTheme = tv({
  slots: {
    confirmationText: 'px-4 py-2 text-center text-[0.875rem] text-muted',
    confirmBtn: 'bg-primary text-on-primary',
  },
})

export type IMenuConfirmationUi = Partial<Record<keyof typeof menuConfirmationTheme.slots, string>>
