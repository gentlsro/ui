import { tv } from '../../theme/tv'

/** Shared by native buttons and links. Slot classes override the resolved variants. */
export const btnTheme = tv({
  slots: {
    base: 'relative flex items-center select-none data-[loading]:cursor-wait transition-colors duration-150 [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none]',
    icon: 'flex shrink-0',
    label: 'max-w-full tracking-[-0.006em]',
    // (the hover tint and, without an icon, the loading cover span the whole button, its border
    // included: the component measures the border)
    focusHelper: 'pointer-events-none absolute inset-0 z-3 cursor-pointer rounded-[inherit] group-hover/btn:bg-current group-hover/btn:opacity-8',
    loading: 'absolute inset-0 z-4 flex cursor-wait items-center justify-center rounded-[inherit]',
    loader: '',
  },
  variants: {
    size: {
      xs: { base: 'min-h-6 min-w-6 gap-x-1.5', icon: 'size-3.5', label: 'py-0.5 text-[0.75rem] leading-none', loader: 'size-3.5' },
      xm: { base: 'min-h-7 min-w-7 gap-x-1.5', icon: 'size-3.5', label: 'py-1 text-[0.75rem] leading-none', loader: 'size-3.5' },
      sm: { base: 'min-h-8 min-w-8 gap-x-1.5 gap-y-0.5', icon: 'size-4', label: 'py-1 text-[0.8125rem] leading-tight', loader: 'size-4' },
      md: { base: 'min-h-9 min-w-9 gap-x-2 gap-y-1', icon: 'size-4.5', label: 'py-1.5 text-[0.875rem] leading-tight', loader: 'size-4.5' },
      lg: { base: 'min-h-11 min-w-11 gap-x-2.5 gap-y-1', icon: 'size-5', label: 'py-2 text-[0.9375rem] leading-tight', loader: 'size-5' },
      auto: { label: 'text-[0.8125rem]' },
    },
    align: {
      left: { base: 'justify-start', label: 'text-left' },
      center: { base: 'justify-center', label: 'text-center' },
      right: { base: 'justify-end', label: 'text-right' },
    },
    hasIcon: {
      true: {
        base: 'data-[loading]:opacity-70 data-[loading]:[&>[data-slot=icon-box]>:not([data-slot=loading])]:invisible',
        loader: 'max-h-full max-w-full',
      },
      false: { loading: 'bg-surface opacity-95' },
    },
    hasLabel: { true: {}, false: { base: 'px-0' } },
    interactive: { true: { base: 'cursor-pointer' } },
    uppercase: { true: { base: 'uppercase tracking-wider' } },
    bold: { true: { base: 'font-medium' } },
    dimmed: { true: { base: 'opacity-90 hover:opacity-100' } },
    round: { true: { base: 'rounded-full' } },
    rounded: { true: { base: 'rounded-custom' } },
    outlined: { true: { base: 'border border-line bg-surface shadow-control hover:border-field-border-hover' } },
    stacked: { true: { base: 'flex-col items-center justify-center gap-y-1 py-1.5', label: 'py-0' } },
    disabled: { true: { base: 'cursor-not-allowed *:cursor-not-allowed' } },
    disableStyle: { filled: {}, flat: {} },
    // Pressing pushes the button in (a slight shrink) and deepens its tint: scale and opacity, so the compositor
    // plays it, and plain CSS, so it answers before the page hydrates. Reduced motion keeps the tint only
    pressable: {
      true: {
        base: 'transition-[color,background-color,border-color,box-shadow,opacity,scale] ease-out motion-safe:active:scale-[0.97] motion-safe:active:duration-75',
        focusHelper: 'group-active/btn:bg-current group-active/btn:opacity-14',
      },
    },
  },
  compoundVariants: [
    { hasLabel: true, size: ['xs', 'xm'], class: { base: 'px-2' } },
    { hasLabel: true, size: 'sm', class: { base: 'px-2.5' } },
    { hasLabel: true, size: 'md', class: { base: 'px-3' } },
    { hasLabel: true, size: 'lg', class: { base: 'px-4' } },
    { rounded: true, size: 'xs', class: { base: 'rounded-md' } },
    // (`round` wins over `rounded`)
    { round: true, rounded: true, class: { base: 'rounded-full' } },
    { disabled: true, disableStyle: 'filled', class: { base: 'border-transparent bg-hover text-faint shadow-none' } },
    { disabled: true, disableStyle: 'flat', class: { base: 'opacity-40!' } },
  ],
  defaultVariants: { size: 'md', hasIcon: false },
})

export type BtnSize = keyof typeof btnTheme.variants.size
export type IBtnUi = Partial<Record<keyof typeof btnTheme.slots, string>>
