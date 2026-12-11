/** gentl's brand and status colours, the default of the `tailwind` module's `uiTheme.colors` */
export const BRAND_COLORS: Record<string, string> = {
  primary: '#075985',
  secondary: '#B6006B',
  tertiary: '#6BB600',
  darker: '#121212',
  positive: '#95CD41',
  negative: '#FC4F4F',
  warning: '#FB923C',
  info: '#60A5FA',
}

/** Colours a theme scope can set through `--color-<name>-rgb` */
const CSS_VARIABLE_COLORS = new Set(['primary', 'secondary', 'tertiary', 'positive', 'negative', 'warning', 'info'])

function hexToChannels(hex: string) {
  const digits = hex.slice(1)
  const full = digits.length <= 4 ? [...digits].map(digit => digit + digit).join('') : digits

  return [0, 2, 4].map(at => Number.parseInt(full.slice(at, at + 2), 16)).join(' ')
}

/** The brand colours as an `@theme` block: `inline`, so a scope's `--color-<name>-rgb` reaches each utility */
export function brandTheme(colors: Record<string, string>) {
  const lines = Object.entries(colors).map(([name, value]) => {
    const resolved = CSS_VARIABLE_COLORS.has(name) && /^#[\da-f]{3,8}$/i.test(value)
      ? `rgb(var(--color-${name}-rgb, ${hexToChannels(value)}))`
      : value

    return `  --color-${name}: ${resolved};`
  })

  return `@theme static inline {\n${lines.join('\n')}\n}`
}

/**
 * The hover and ink tokens of a brand colour an app changed: `app/css/tailwind.css` writes gentl's own as fixed values
 * (gentl-solid's), which would keep gentl's blue and magenta next to the app's colour. Derived the way a theme scope
 * derives them (`app/css/theme.css`); emitted after the layers' styles, so they win
 */
export function brandDerivedTheme(colors: Record<string, string>) {
  const lines = ['primary', 'secondary']
    .filter(name => colors[name] && colors[name]!.toLowerCase() !== BRAND_COLORS[name]!.toLowerCase())
    .flatMap(name => [
      `  --color-${name}-hover: color-mix(in srgb, var(--color-${name}) 85%, black);`,
      `  --color-${name}-ink: light-dark(color-mix(in srgb, var(--color-${name}) 65%, black), color-mix(in srgb, var(--color-${name}) 55%, white));`,
    ])

  return lines.length ? `@theme static {\n${lines.join('\n')}\n}` : ''
}
