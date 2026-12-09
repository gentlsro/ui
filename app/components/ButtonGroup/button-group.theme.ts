import { tv } from '../../theme/tv'

/**
 * The ButtonGroup look. `pill`: equal columns (each as wide as the widest option) in a rounded outline, the active
 * option a filled pill. `segmented`: one recessed track with the active option raised; compact, for dense panels.
 * The `ui` prop merges over these slots: `button` goes on every option, `active` over it on the active one
 */
export const buttonGroupTheme = tv({
  slots: {
    base: 'w-fit max-w-full',
    button: '',
    active: '',
  },
  variants: {
    variant: {
      pill: {
        base: 'inline-grid auto-cols-fr grid-flow-col gap-0.5 rounded-full border border-line p-0.5',
        button: 'justify-center rounded-full!',
        active: 'bg-primary text-on-primary',
      },
      segmented: {
        base: 'inline-flex min-h-7 shrink-0 items-stretch gap-0.5 rounded-custom border border-line bg-hover p-0.5',
        // (the outer radius less the border and the padding, so the corners are concentric)
        button: 'rounded-[calc(var(--radius-custom)-3px)]! px-2 text-[0.75rem] leading-none font-medium tracking-normal text-muted transition-colors hover:text-ink',
        // (raised above the track in both schemes: white on light, the raised grey on dark)
        active: 'bg-raised text-ink! shadow-sm ring-1 ring-raised-ring',
      },
    },
  },
  defaultVariants: { variant: 'pill' },
})

export type ButtonGroupVariant = keyof typeof buttonGroupTheme.variants.variant

/** Classes for the ButtonGroup's parts, merged over `buttonGroupTheme` */
export type IButtonGroupUi = Partial<Record<keyof typeof buttonGroupTheme.slots, string>>
