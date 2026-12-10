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
        base: 'inline-grid auto-cols-fr grid-flow-col gap-0.5 rounded-full border border-line-soft bg-surface-muted p-0.5',
        button: 'justify-center rounded-full! font-medium text-muted hover:text-ink',
        active: 'bg-primary text-on-primary! shadow-control',
      },
      segmented: {
        base: 'inline-flex min-h-8 shrink-0 items-stretch gap-0.5 rounded-custom border border-line-soft bg-surface-muted p-0.5',
        // Concentric inner radius & fixed font-medium across active/inactive so switching never shifts width
        button: 'rounded-[calc(var(--radius-custom)-2px)]! px-2.5 text-[0.8125rem] leading-none font-medium tracking-normal text-muted transition-colors hover:text-ink',
        active: 'bg-raised text-ink! shadow-control ring-1 ring-raised-ring',
      },
    },
  },
  defaultVariants: { variant: 'pill' },
})

export type ButtonGroupVariant = keyof typeof buttonGroupTheme.variants.variant

/** Classes for the ButtonGroup's parts, merged over `buttonGroupTheme` */
export type IButtonGroupUi = Partial<Record<keyof typeof buttonGroupTheme.slots, string>>
