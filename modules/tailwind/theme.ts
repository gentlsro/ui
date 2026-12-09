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
