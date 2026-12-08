// @unocss-include
import { tv } from '../../theme/tv'

/**
 * The Stepper look; the `ui` prop merges over these slots. Each step's parts carry `data-state` (`active`,
 * `completed`, `error`, `upcoming`) and `data-disabled`; the separator after a passed step `data-state="completed"`
 */
export const stepperTheme = tv({
  slots: {
    base: 'flex w-full',
    // (the `ol` of steps; rendered after the steps so they register first, shown first)
    navigation: 'order-first flex',
    item: 'flex min-w-0',
    trigger: 'flex min-w-0 cursor-pointer rounded-custom border-none bg-transparent p-0 text-inherit outline-none focus-visible:focus-ring disabled:cursor-default data-disabled:opacity-50',
    indicator: [
      'flex size-(--stepper-indicator) shrink-0 items-center justify-center rounded-full border-2 border-solid font-semibold leading-none tabular-nums',
      'transition-[color,background-color,border-color,box-shadow] duration-200',
    ],
    icon: 'shrink-0',
    separator: 'shrink-0 rounded-full bg-line transition-colors duration-200 data-[state=completed]:bg-primary-ink',
    text: 'flex min-w-0 flex-col gap-0.5',
    label: 'truncate font-semibold leading-tight text-ink transition-colors duration-200',
    description: 'line-clamp-2 leading-tight text-subtle',
    // (the steps' content; takes no space, and no gap, when the active step has none)
    panels: 'min-w-0 [&:not(:has(>[data-slot=step]:not(:empty)))]:hidden',
    // (the active step's content)
    step: 'w-full',
  },
  variants: {
    layout: {
      horizontal: {
        base: 'flex-col gap-4',
        navigation: 'w-full items-center gap-2',
        item: 'flex-auto items-center gap-2 last:flex-initial',
        trigger: 'items-center gap-2 text-left',
        separator: 'h-0.5 min-w-4 flex-1',
        text: 'min-h-(--stepper-indicator) justify-center',
        panels: 'w-full',
      },
      horizontalBottom: {
        base: 'flex-col gap-4',
        navigation: 'w-full items-start',
        item: 'relative flex-1 flex-col items-center',
        trigger: 'flex-col items-center gap-2 px-2 text-center',
        separator: 'absolute top-[calc(var(--stepper-indicator)/2_-_1px)] right-[calc(-50%_+_var(--stepper-indicator)/2_+_0.5rem)] left-[calc(50%_+_var(--stepper-indicator)/2_+_0.5rem)] h-0.5',
        text: 'items-center',
        panels: 'w-full',
      },
      vertical: {
        base: 'items-start gap-6',
        navigation: 'shrink-0 flex-col',
        item: 'flex-col',
        trigger: 'items-start gap-3 text-left',
        separator: 'mx-[calc(var(--stepper-indicator)/2_-_1px)] my-1 min-h-6 w-0.5 self-start',
        text: 'min-h-(--stepper-indicator) justify-center',
        panels: 'flex-1',
      },
    },
    size: {
      // (the indicator size is shared with the separator's position)
      xs: { base: '[--stepper-indicator:1.5rem]', indicator: 'text-[0.625rem]', icon: 'size-3', label: 'text-xs', description: 'text-[0.625rem]' },
      sm: { base: '[--stepper-indicator:1.75rem]', indicator: 'text-xs', icon: 'size-3.5', label: 'text-sm', description: 'text-xs' },
      md: { base: '[--stepper-indicator:2rem]', indicator: 'text-sm', icon: 'size-4', label: 'text-sm', description: 'text-xs' },
      lg: { base: '[--stepper-indicator:2.5rem]', indicator: 'text-base', icon: 'size-5', label: 'text-base', description: 'text-sm' },
    },
    status: {
      upcoming: { indicator: 'border-line bg-surface text-subtle', label: 'text-subtle' },
      active: { indicator: 'border-primary bg-primary text-on-primary ring-4 ring-primary/20' },
      completed: { indicator: 'border-primary bg-primary text-on-primary' },
      error: { indicator: 'border-danger-strong bg-danger-strong text-white', label: 'text-danger-ink', description: 'text-danger-ink/80' },
    },
  },
  defaultVariants: { layout: 'horizontal', size: 'md' },
})

/** Classes for the Stepper's parts, merged over `stepperTheme` */
export type IStepperUi = Partial<Record<keyof typeof stepperTheme.slots, string>>

export type IStepperLayout = keyof typeof stepperTheme.variants.layout
