import { tv } from '../../theme/tv'

/**
 * The AnchoredMenuBtn panel. The button's copy sits in the `row` at the corner
 * the menu grew from: the top row when it opens downwards, the bottom row when
 * it opens upwards (`side`), at the start or the end of the row (`align`).
 * `body` holds the default slot and scrolls on its own, so the row stays put
 */
export const anchoredMenuBtnTheme = tv({
  slots: {
    base: 'flex max-h-[inherit] min-h-0 flex-col',
    row: 'flex shrink-0 items-center gap-1',
    anchor: 'flex shrink-0 items-center',
    title: 'min-w-0 truncate px-1 text-[0.8125rem] leading-5 font-semibold text-ink',
    close: 'ms-auto me-1 text-subtle hover:text-ink',
    body: 'flex min-h-0 flex-col gap-1 overflow-auto p-1',
  },
  variants: {
    side: {
      bottom: {},
      top: { base: 'flex-col-reverse' },
    },
    align: {
      start: {},
      // (the button's place is last and closes the menu, its close button at the button's end)
      end: { anchor: 'order-last ms-auto justify-end', title: 'ps-2', close: 'm-0' },
    },
  },
  defaultVariants: { side: 'bottom', align: 'start' },
})

/** Classes for the AnchoredMenuBtn's parts, merged over `anchoredMenuBtnTheme` */
export type IAnchoredMenuBtnUi = Partial<Record<keyof typeof anchoredMenuBtnTheme.slots, string>>
