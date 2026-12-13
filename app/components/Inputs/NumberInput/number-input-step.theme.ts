import { tv } from '../../../theme/tv'

/**
 * The step buttons of NumberInput and CurrencyInput. With a mouse the filled carets stack at the end of the
 * field; on a touch screen (`pointer: coarse`) − and + side by side, each a finger wide (44 px) and as tall as the
 * field
 */
export const numberInputStepTheme = tv({
  slots: {
    base: 'flex w-4 shrink flex-col pointer-coarse:w-auto pointer-coarse:shrink-0 pointer-coarse:flex-row-reverse pointer-coarse:self-stretch pointer-coarse:not-last:border-r pointer-coarse:border-line',
    button: 'touch-none pointer-coarse:h-auto pointer-coarse:w-11 pointer-coarse:self-stretch pointer-coarse:rounded-none pointer-coarse:border-l pointer-coarse:border-line',
    // Match the cropped 14-unit viewBox in Solid with the full 24-unit Material glyph.
    caret: 'scale-[1.7] pointer-coarse:hidden',
    touch: 'hidden size-4 pointer-coarse:block',
  },
  variants: {
    size: {
      xs: { caret: 'size-2.5' },
      sm: { caret: 'size-3' },
      md: { caret: 'size-4' },
      lg: { caret: 'size-4' },
    },
  },
  defaultVariants: { size: 'md' },
})

/** On a touch screen the append row that holds the step takes the field's height, so − and + do too */
export const NUMBER_STEP_ADDON = 'pointer-coarse:self-stretch pointer-coarse:pr-0'
