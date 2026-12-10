/** Tailwind 4 over the UI theme, and Tailwind 4 spellings for UnoCSS classes, for the codemods */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compile } from 'tailwindcss'
import { BRAND_COLORS, brandTheme } from '../../modules/tailwind/theme.ts'

export const UI_ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')

/**
 * The stylesheet the codemods build against: Tailwind's theme, the brand colours, the UI theme, its legacy names and
 * `cssFiles` (an app's own `tailwind.css`)
 */
export function tailwindEntry(cssFiles: string[]) {
  return [
    '@import \'tailwindcss/theme.css\' layer(theme);',
    brandTheme(BRAND_COLORS),
    `@import ${JSON.stringify(join(UI_ROOT, 'app/css/tailwind.css'))};`,
    `@import ${JSON.stringify(join(UI_ROOT, 'app/css/legacy.css'))};`,
    ...cssFiles.map(file => `@import ${JSON.stringify(file)};`),
    '@import \'tailwindcss/utilities.css\';',
  ].join('\n')
}

/** Compiles `css` (which imports what it needs) as `@tailwindcss/vite` would */
export function compileTailwind(css: string) {
  const require = createRequire(import.meta.url)
  const tailwindDir = dirname(require.resolve('tailwindcss/package.json'))

  return compile(css, {
    base: UI_ROOT,
    loadStylesheet: async (id: string, base: string) => {
      const path = id.startsWith('tailwindcss/') ? join(tailwindDir, id.slice('tailwindcss/'.length)) : resolve(base, id)

      return { path, base: dirname(path), content: readFileSync(path, 'utf8') }
    },
  })
}

/** Whether a class builds anything in Tailwind 4 over `tailwindEntry(cssFiles)` */
export async function createBuilds(cssFiles: string[]) {
  const tailwind = await compileTailwind(tailwindEntry(cssFiles))
  const verdicts = new Map<string, boolean>()
  let size = tailwind.build([]).length

  return (token: string) => {
    if (!verdicts.has(token)) {
      const next = tailwind.build([token]).length

      verdicts.set(token, next > size)
      size = next
    }

    return verdicts.get(token)!
  }
}

/** UnoCSS's `rounded-<n>` (n × 0.25rem) in Tailwind 4's named radii */
const ROUNDED = { 0: 'rounded-none', 1: 'rounded-sm', 2: 'rounded-lg', 3: 'rounded-xl', 4: 'rounded-2xl' } as Record<string, string>

const FONT_WEIGHTS = { 100: 'thin', 200: 'extralight', 300: 'light', 400: 'normal', 500: 'medium', 600: 'semibold', 700: 'bold', 800: 'extrabold', 900: 'black' } as Record<string, string>

/** UnoCSS utilities with another name in Tailwind 4 */
const RENAMED: Record<string, string> = {
  'content-empty': 'content-[\'\']',
  'decoration-none': 'no-underline',
  'break-anywhere': 'wrap-anywhere',
  'rounded-inherit': 'rounded-[inherit]',
  'mono': 'font-mono',
  'semibold': 'font-semibold',
  'inset-block-0': 'inset-y-0',
  'inset-inline-0': 'inset-x-0',
}

/** Tailwind 4 spellings for one UnoCSS utility (without variants and `!`), the likeliest first */
export function respell(utility: string): string[] {
  const out: string[] = [utility]
  const negative = utility.startsWith('-') ? '-' : ''
  const body = negative ? utility.slice(1) : utility

  // p-x-2 → px-2, m-l-4 → ml-4, m-b--2px → -mb-2px
  const spacing = body.match(/^([pm])-([xytrblse])-(-?)([^-].*)$/)
  if (spacing) {
    out.push(`${negative || spacing[3]}${spacing[1]}${spacing[2]}-${spacing[4]}`)
  }

  // w-screen-md → w-(--breakpoint-md)
  const screen = body.match(/^((?:min-|max-)?w)-screen-(\w+)$/)
  if (screen) {
    out.push(`${screen[1]}-(--breakpoint-${screen[2]})`)
  }

  // color-red-500 → text-red-500, c-red → text-red
  const color = body.match(/^(?:color|c)-(.+)$/)
  if (color) {
    out.push(`text-${color[1]}`)
  }

  // op-50 → opacity-50
  const opacity = body.match(/^op(?:acity)?-(\d+)$/)
  if (opacity) {
    out.push(`opacity-${opacity[1]}`)
  }

  // font-rem-14 → text-[0.875rem]
  const fontRem = body.match(/^(?:font|text)-rem-(\d+(?:\.\d+)?)$/)
  if (fontRem) {
    out.push(`text-[${Number(fontRem[1]) / 16}rem]`)
  }

  // rounded-1 → rounded-sm, rounded-1.5 → rounded-[0.375rem], rounded-r-0 → rounded-r-none
  const rounded = body.match(/^rounded-(?:([trblse]{1,2})-)?(\d+(?:\.\d+)?)$/)
  if (rounded) {
    const side = rounded[1] ? `-${rounded[1]}` : ''
    const named = ROUNDED[rounded[2]!]
    out.push(named ? named.replace('rounded', `rounded${side}`) : `rounded${side}-[${Number(rounded[2]) / 4}rem]`)
  }

  // top--2 → -top-2, outline-offset--1 → -outline-offset-1
  const trailingNegative = body.match(/^([a-z-]+?)--(\d.*)$/)
  if (trailingNegative) {
    out.push(`-${trailingNegative[1]}-${trailingNegative[2]}`)
  }

  // text-neutral-8 → text-neutral-800 (UnoCSS's one-digit shades)
  const shade = body.match(/^(?:color|c|text|bg|border|outline|ring|fill|stroke|decoration)-([a-z]+)-(\d)$/)
  if (shade && !['spacing'].includes(shade[1]!)) {
    out.push(body.replace(/^(?:color|c)-/, 'text-').replace(/-(\d)$/, '-$100'))
  }

  // font-500 → font-medium
  const weight = body.match(/^font-([1-9]00)$/)
  if (weight) {
    out.push(`font-${FONT_WEIGHTS[weight[1]!]}`)
  }

  // bg-truegray-100 → bg-true-gray-100 (UnoCSS's alias)
  for (const candidate of [...out].filter(candidate => candidate.includes('truegray'))) {
    out.push(`${candidate === body ? negative : ''}${candidate.replace('truegray', 'true-gray')}`)
  }

  // border-t-custom → border-t (UnoCSS's preset: the custom border width, 1px)
  const customBorder = body.match(/^border-([trblxy])-custom$/)
  if (customBorder) {
    out.push(`border-${customBorder[1]}`)
  }

  // border-1.5 → border-[1.5px]
  const borderWidth = body.match(/^(border(?:-[trblxyse])?)-(\d+\.\d+)$/)
  if (borderWidth) {
    out.push(`${borderWidth[1]}-[${borderWidth[2]}px]`)
  }

  const renamed = RENAMED[body]
  if (renamed) {
    out.push(`${negative}${renamed}`)
  }

  // @md:cols-2 → @md:grid-cols-2 (the variant is split off before)
  const cols = body.match(/^cols-(\d+)$/)
  if (cols) {
    out.push(`grid-cols-${cols[1]}`)
  }

  // transition-border-color → transition-[border-color]
  const transition = body.match(/^transition-([-a-z][a-z]*-[-a-z]+)$/)
  if (transition) {
    out.push(`transition-[${transition[1]}]`)
  }

  // bg-$x → bg-(--x), color-$x → text-(--x)
  for (const candidate of [...out]) {
    const cssVar = candidate.match(/^([a-z-]+)-\$([\w-]+)$/)
    if (cssVar) {
      out.push(`${candidate === body ? negative : ''}${cssVar[1]}-(--${cssVar[2]})`)
    }
  }

  // w-8px → w-[8px], text-13px → text-[13px], duration-300ms → duration-[300ms], (and after p-x-2 → px-[8px])
  for (const candidate of [...out]) {
    const unit = candidate.match(/^(-?[a-z-]+?)-(\d+(?:\.\d+)?(?:px|rem|em|vh|vw|svh|dvh|%|ms|s|deg|ch|fr))$/)
    if (unit) {
      out.push(`${unit[1]}-[${unit[2]}]`)
    }
  }

  return [...new Set(out)]
}

/** Splits `hover:dark:bg-x` into its variants and the utility, at the last top-level `:` */
export function splitVariants(token: string) {
  let depth = 0
  let at = -1

  for (let index = 0; index < token.length; index++) {
    const char = token[index]

    if (char === '[' || char === '(') {
      depth++
    } else if (char === ']' || char === ')') {
      depth--
    } else if (char === ':' && depth === 0) {
      at = index
    }
  }

  return { variants: token.slice(0, at + 1), utility: token.slice(at + 1) }
}

/** The Tailwind 4 class for a UnoCSS class, or `undefined` when nothing builds */
export function toTailwind(token: string, builds: (token: string) => boolean) {
  const { variants: rawVariants, utility: rawUtility } = splitVariants(token)
  const variants = rawVariants.replace(/(^|:)lt-([\w-]+):/g, '$1max-$2:')
  const important = rawUtility.startsWith('!') || rawUtility.endsWith('!')
  const utility = rawUtility.replace(/^!|!$/g, '')

  for (const candidate of respell(utility)) {
    const spelled = `${variants}${candidate}${important ? '!' : ''}`

    if (builds(spelled)) {
      return spelled
    }
  }
}

/** Splits at whitespace outside `[]` and `()` */
export function splitTopLevel(list: string) {
  const tokens: string[] = []
  let depth = 0
  let token = ''

  for (const char of list) {
    depth += '[('.includes(char) ? 1 : ')]'.includes(char) ? -1 : 0

    if (/\s/.test(char) && depth === 0) {
      tokens.push(token)
      token = ''
    } else {
      token += char
    }
  }

  return [...tokens, token].filter(Boolean)
}

/** `hover:(a b) light:(c hover:(d))` → `hover:a hover:b light:c light:hover:d` */
export function expandGroups(list: string, prefix = ''): string[] {
  return splitTopLevel(list).flatMap(token => {
    let depth = 0

    for (let index = 0; index < token.length; index++) {
      const char = token[index]!

      if (char === '(' && depth === 0 && token[index - 1] === ':' && token.endsWith(')')) {
        return expandGroups(token.slice(index + 1, -1), `${prefix}${token.slice(0, index)}`)
      }

      depth += char === '[' ? 1 : char === ']' ? -1 : 0
    }

    return [`${prefix}${token}`]
  })
}
