// @unocss-include
import { tv } from '../../theme/tv'

/**
 * The input label's look. It rests over the value or floats above it (`floating`: stacked, a placeholder or a value);
 * while the field has focus it floats too, through the field's `group/field`. The `ui` prop merges over these slots.
 * The float animates only once mounted (the component's style), so the first render doesn't slide in
 */
export const inputLabelTheme = tv({
  slots: {
    base: 'block max-w-full origin-top-left cursor-text px-3 tracking-wide break-words text-muted ease-linear active:text-primary-ink group-focus-within/wrapper:text-primary-ink',
    // (the line height here: a font size on the label would drop it in the merge)
    content: 'flex w-full max-w-full items-start gap-0.5 leading-tight',
    text: 'truncate',
    hint: 'pointer-events-auto relative -top-0.5 inline-flex flex-none cursor-help items-start',
    hintIcon: 'size-3 text-info-ink',
  },
  variants: {
    layout: {
      'regular': { base: 'absolute' },
      'label-inside': { base: 'absolute', hint: '-top-2' },
      'inline': {
        base: '-order-1 shrink-0 text-[0.8125rem] max-md:px-1 md:w-(--label-width) md:max-w-(--label-width) md:min-w-(--label-width) md:px-0 md:py-0.5 md:text-right md:text-[0.875rem]',
        content: 'md:justify-end',
        text: 'overflow-visible whitespace-normal [text-overflow:clip]',
      },
    },
    size: {
      xs: { base: 'text-[0.8125rem]' },
      sm: { base: 'text-[0.875rem]' },
      md: {},
      lg: { base: 'text-base' },
    },
    floating: { true: {} },
    focusable: { false: {} },
    required: { true: { text: "after:text-danger-ink after:content-['_*']" } },
    invalid: { true: { base: 'group-focus-within/wrapper:text-danger-ink' } },
    hasHint: { true: {} },
    mobileHint: { true: { hint: '-m-1 cursor-pointer p-1' } },
  },
  compoundVariants: [
    // Not inline: the label spans the field and truncates; a hint icon may stick out of it
    { layout: ['regular', 'label-inside'], class: { base: 'top-0 left-0 w-full truncate overflow-hidden' } },
    { layout: ['regular', 'label-inside'], hasHint: true, class: { base: 'overflow-visible' } },

    // Resting over the value, by size
    { size: 'sm', layout: 'label-inside', class: { base: 'translate-y-[11px]' } },
    { size: 'sm', layout: 'regular', class: { base: 'translate-y-[23.5px]' } },
    { size: 'md', layout: 'label-inside', class: { base: 'translate-y-[11.5px]' } },
    { size: 'md', layout: 'regular', class: { base: 'translate-y-[26px]' } },
    { size: 'lg', layout: 'label-inside', class: { base: 'translate-y-[16.5px]' } },
    { size: 'lg', layout: 'regular', class: { base: 'translate-y-[30px]' } },
    { size: ['xs', 'sm'], layout: 'inline', class: { base: 'text-[0.75rem] md:text-[0.75rem]' } },

    // Floating above the value (stacked, a placeholder or a value); a regular one compensates a prepend's width
    { floating: true, layout: ['regular', 'label-inside'], class: { base: 'text-[0.75rem]' } },
    { floating: true, layout: 'label-inside', class: { base: 'translate-y-[3px] rounded-t-(--radius-custom)' } },
    { floating: true, layout: 'regular', class: { base: '-translate-y-px left-(--prependWidth) px-1' } },

    // The field has focus: the label floats
    {
      layout: ['regular', 'label-inside'],
      class: { base: 'group-focus-within/field:text-[0.75rem]' },
    },
    {
      layout: 'label-inside',
      class: { base: 'group-focus-within/field:translate-y-[3px] group-focus-within/field:rounded-t-(--radius-custom)' },
    },
    {
      layout: 'regular',
      class: { base: 'group-focus-within/field:-translate-y-px group-focus-within/field:left-(--prependWidth) group-focus-within/field:px-1' },
    },

    // Inline: a click on the label goes through to the field unless it focuses the input
    { layout: 'inline', focusable: false, class: { base: 'pointer-events-none' } },
  ],
  defaultVariants: { layout: 'regular', size: 'md', floating: false, focusable: false },
})

/** Classes for the InputLabel's parts, merged over `inputLabelTheme` */
export type IInputLabelUi = Partial<Record<keyof typeof inputLabelTheme.slots, string>>
