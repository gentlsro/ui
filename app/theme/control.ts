// @unocss-include
/**
 * The colour presets of the choice controls (Checkbox, later Radio and Toggle): each sets `--control`, the box and
 * fill colour, and `--control-on`, the mark on that fill, from the role tokens (`app/css/theme.css`). Mirrors
 * gentl-solid's `control.ts`
 */
export const controlColors = {
  primary: '[--control:var(--color-primary-ink)] [--control-on:var(--color-on-primary-ink)]',
  secondary: '[--control:var(--color-control-secondary)] [--control-on:var(--color-on-secondary)]',
  positive: '[--control:var(--color-control-positive)]',
  warning: '[--control:var(--color-control-warning)]',
  negative: '[--control:var(--color-danger)]',
  info: '[--control:var(--color-control-info)]',
  light: '[--control:var(--color-control-light)] [--control-on:var(--color-control-darker)]',
  dark: '[--control:var(--color-control-dark)]',
  darker: '[--control:var(--color-control-darker)]',
  // (grey: the ink of a neutral control, with the page colour for its mark)
  neutral: '[--control:var(--color-neutral-ink)] [--control-on:var(--color-surface)]',
}

export type ControlColorPreset = keyof typeof controlColors

/** A preset, or any CSS colour: `var(--brand)`, `#e11d48`, `oklch(0.6 0.2 30)` */
export type ControlColor = ControlColorPreset | (string & {})

export type ControlSize = 'xs' | 'sm' | 'md' | 'lg'

function isPreset(color: ControlColor): color is ControlColorPreset {
  return Object.hasOwn(controlColors, color)
}

/** The `color` variant for a preset; undefined (the theme's default) for a custom colour */
export function colorVariant(color: ControlColor | undefined) {
  return color && isPreset(color) ? color : undefined
}

/** A custom colour goes inline, where it outweighs the preset's class */
export function colorStyle(color: ControlColor | undefined) {
  return !color || isPreset(color) ? undefined : { '--control': color }
}
