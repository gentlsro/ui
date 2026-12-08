// @unocss-include
import { computed } from 'vue'
import { tv } from '../../theme/tv'

/**
 * The Loader look: `block` is a spinner (two grey `track` arcs and the coloured `indicator` arc), `inline` three
 * fading dots (the `indicator`). `size` takes a preset or any classes (`h-5 w-5`); `color` adds to the indicator
 * (`fill-danger`). The `ui` prop merges over these slots
 */
export const loaderTheme = tv({
  slots: {
    base: 'shrink-0',
    track: 'fill-line',
    indicator: 'fill-primary-ink',
  },
  variants: {
    variant: { block: {}, inline: {} },
    size: { xs: {}, xm: {}, sm: {}, md: {}, lg: {}, xl: {} },
  },
  compoundVariants: [
    { variant: 'block', size: 'xs', class: { base: 'size-6' } },
    { variant: 'block', size: 'xm', class: { base: 'size-8' } },
    { variant: 'block', size: 'sm', class: { base: 'size-10' } },
    { variant: 'block', size: 'md', class: { base: 'size-12' } },
    { variant: 'block', size: 'lg', class: { base: 'size-16' } },
    { variant: 'block', size: 'xl', class: { base: 'size-20' } },
    { variant: 'inline', size: 'xs', class: { base: 'h-5 w-10' } },
    { variant: 'inline', size: 'xm', class: { base: 'h-8 w-16' } },
    { variant: 'inline', size: 'sm', class: { base: 'h-10 w-20' } },
    { variant: 'inline', size: 'md', class: { base: 'h-12 w-24' } },
    { variant: 'inline', size: 'lg', class: { base: 'h-16 w-32' } },
    { variant: 'inline', size: 'xl', class: { base: 'h-20 w-40' } },
  ],
  // (no default size: a loader sized by classes or a number takes none)
  defaultVariants: { variant: 'block' },
})

export type LoaderSize = keyof typeof loaderTheme.variants.size

/** Classes for the Loader's parts, merged over `loaderTheme` */
export type ILoaderUi = Partial<Record<keyof typeof loaderTheme.slots, string>>

/** A size preset, or classes (`h-5 w-5`); `LoaderInline` also takes a number on the spacing scale (1 = 0.25rem) */
export function useLoaderTheme(
  variant: 'block' | 'inline',
  props: { size?: LoaderSize | number | string, color?: string, ui?: ILoaderUi },
) {
  const isPreset = computed(() => typeof props.size === 'string' && Object.hasOwn(loaderTheme.variants.size, props.size))
  const isNumeric = computed(() => typeof props.size === 'number' || /^\d+(?:\.\d+)?$/.test(String(props.size ?? '')))

  const ui = computed(() => {
    const theme = loaderTheme({ variant, size: isPreset.value ? props.size as LoaderSize : undefined })
    const sizeClass = isPreset.value || isNumeric.value ? undefined : props.size as string | undefined

    return {
      base: theme.base({ class: [sizeClass, props.ui?.base] }),
      track: theme.track({ class: props.ui?.track }),
      indicator: theme.indicator({ class: [props.color, props.ui?.indicator] }),
    }
  })

  // UnoCSS cannot extract a runtime `h-${size}` class, so a numeric size goes inline
  const style = computed(() => {
    if (!isNumeric.value) {
      return undefined
    }

    const size = `${Number(props.size) * 0.25}rem`

    return { height: size, width: size }
  })

  return { ui, style }
}
