// @unocss-include
import { tv } from '../../theme/tv'

/**
 * The Toggle look: a track with a bullet that slides to the end of the state (left unchecked, middle indeterminate,
 * right checked). `contained` keeps the bullet inside the track; otherwise it is larger and sticks out of it. The `ui`
 * prop merges over these slots; state reaches the classes as variants here and as `data-state` on the root
 */
export const toggleTheme = tv({
  slots: {
    base: 'relative flex cursor-pointer items-center gap-1 rounded-custom outline-none select-none [-webkit-tap-highlight-color:transparent] focus-visible:focus-ring',
    track: 'relative flex shrink-0 items-center self-start rounded-full border border-field-border',
    bullet: 'relative flex items-center justify-center rounded-full ease-linear [transition:transform_0.25s,box-shadow_0.15s]',
    icon: '',
    label: 'pr-3',
    // (the hover tint over the whole control)
    hover: 'pointer-events-none absolute inset-0 z-3 rounded-[inherit] group-hover/toggle:bg-current/10',
  },
  variants: {
    size: {
      xs: { label: 'py-0.5 text-[0.8125rem]' },
      sm: { label: 'mb-0.5 py-1 text-sm' },
      md: { label: 'mb-[3px] py-1' },
      lg: { label: 'mb-[3px] py-1 text-lg' },
      auto: {},
    },
    contained: { true: {}, false: {} },
    state: {
      checked: { track: 'border-control-positive bg-control-positive/15', bullet: 'bg-control-positive' },
      unchecked: { track: 'border-danger bg-danger/15', bullet: 'bg-danger' },
      indeterminate: { track: 'border-neutral-ink bg-neutral-ink/15', bullet: 'bg-neutral-ink' },
    },
    hover: { true: { base: 'group/toggle', bullet: 'group-hover/toggle:ring-4 group-hover/toggle:ring-hover' } },
    readonly: { true: { base: 'cursor-default', track: 'border-dotted' } },
    disabled: { true: { base: 'cursor-not-allowed opacity-50' } },
  },
  compoundVariants: [
    // Track and bullet sizes; a bullet that isn't contained is as tall as the control and sticks out of the track
    { size: 'xs', contained: false, class: { track: 'my-[5px] mr-1.5 ml-2 h-4.5 w-8', bullet: 'size-5' } },
    { size: 'xs', contained: true, class: { track: 'mx-1.5 my-[5px] h-4.5 w-8', bullet: 'size-3.5' } },
    { size: 'sm', contained: false, class: { track: 'my-1.25 mr-1.5 ml-3 h-5.5 w-9.5', bullet: 'size-6' } },
    { size: 'sm', contained: true, class: { track: 'mx-1.5 my-1.25 h-5.5 w-9.5', bullet: 'size-4.5' } },
    { size: 'md', contained: false, class: { track: 'my-[5px] mr-2 ml-4 h-6 w-11', bullet: 'size-7' } },
    { size: 'md', contained: true, class: { track: 'my-[5px] mr-2 ml-2.5 h-6 w-11', bullet: 'size-5' } },
    { size: 'lg', contained: false, class: { track: 'my-1.5 mr-2 ml-4.5 h-7 w-12', bullet: 'size-8' } },
    { size: 'lg', contained: true, class: { track: 'my-1.5 mr-2 ml-2.5 h-7 w-12', bullet: 'size-6' } },

    // Bullet position: unchecked
    { size: 'xs', contained: false, state: 'unchecked', class: { bullet: 'translate-x-[-4px] translate-y-[-0.5px]' } },
    { size: 'sm', contained: false, state: 'unchecked', class: { bullet: 'translate-x-[-4px]' } },
    { size: ['md', 'lg'], contained: false, state: 'unchecked', class: { bullet: 'translate-x-[-6px]' } },
    { size: ['xs', 'sm', 'md', 'lg'], contained: true, state: 'unchecked', class: { bullet: 'translate-x-[1.5px]' } },

    // Bullet position: checked
    { size: 'xs', contained: false, state: 'checked', class: { bullet: 'translate-x-[14px]' } },
    { size: 'xs', contained: true, state: 'checked', class: { bullet: 'translate-x-[15px]' } },
    { size: 'sm', contained: false, state: 'checked', class: { bullet: 'translate-x-[16px]' } },
    { size: 'sm', contained: true, state: 'checked', class: { bullet: 'translate-x-[17px]' } },
    { size: ['md', 'lg'], contained: false, state: 'checked', class: { bullet: 'translate-x-[20px]' } },
    { size: ['md', 'lg'], contained: true, state: 'checked', class: { bullet: 'translate-x-[21px]' } },

    // Bullet position: indeterminate
    { size: 'xs', contained: false, state: 'indeterminate', class: { bullet: 'translate-x-[5px]' } },
    { size: 'xs', contained: true, state: 'indeterminate', class: { bullet: 'translate-x-[8px]' } },
    { size: 'sm', contained: false, state: 'indeterminate', class: { bullet: 'translate-x-[6px]' } },
    { size: 'sm', contained: true, state: 'indeterminate', class: { bullet: 'translate-x-[9px]' } },
    { size: ['md', 'lg'], contained: false, state: 'indeterminate', class: { bullet: 'translate-x-[7px]' } },
    { size: 'md', contained: true, state: 'indeterminate', class: { bullet: 'translate-x-[11px]' } },
    { size: 'lg', contained: true, state: 'indeterminate', class: { bullet: 'translate-x-[12px]' } },

    // Read-only: a paler, dotted bullet
    { readonly: true, state: 'checked', class: { bullet: 'border-2 border-dotted border-control-positive bg-control-positive/50' } },
    { readonly: true, state: 'unchecked', class: { bullet: 'border-2 border-dotted border-danger bg-danger/50' } },
  ],
  defaultVariants: { size: 'sm', contained: true, state: 'unchecked' },
})

/** Classes for the Toggle's parts, merged over `toggleTheme` */
export type IToggleUi = Partial<Record<keyof typeof toggleTheme.slots, string>>
