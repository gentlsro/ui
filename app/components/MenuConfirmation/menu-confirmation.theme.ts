import { tv } from '../../theme/tv'

/**
 * The MenuConfirmation's own parts. The panel itself is themed by `menuTheme` / `dialogTheme` (its `ui` map reaches
 * the MenuProxy)
 */
export const menuConfirmationTheme = tv({
  slots: {
    confirmationText: 'text-left text-[0.875rem] leading-relaxed text-muted',
    confirmBtn: 'bg-primary text-on-primary',
  },
})

export type IMenuConfirmationUi = Partial<Record<keyof typeof menuConfirmationTheme.slots, string>>
