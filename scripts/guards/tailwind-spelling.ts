/**
 * Lists the classes in the UI layer that UnoCSS understands and Tailwind 4 does not: UnoCSS-only spellings (`p-x-2`,
 * `color-red-500`, `op-50`, `h6`, `w-8px`), the legacy palette (`true-gray`), the `gentlUIPreset` shortcuts (`bg-ca`,
 * `flex-center`, `fit`), variant groups (`hover:(…)`), `--apply` and `theme()`. Tailwind decides: each class UnoCSS
 * generates is built with Tailwind 4 over the end-state theme (`app/css/theme.css` as `@theme`, the brand colours,
 * the breakpoints); one it can't build is listed, and so is any use of `app/css/legacy.css`. Attributify is the
 * other guard's (`attributify.ts`).
 *
 * Report-only until the component families are done; `--strict` fails on any finding.
 *   bun packages/UI/scripts/guards/tailwind-spelling.ts [--strict] [path-glob]
 */
import { readFileSync } from 'node:fs'
import process from 'node:process'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { compile } from 'tailwindcss'
import { BREAKPOINTS } from '../../app/constants/breakpoints'
import { classSource, createUIGenerator, extractTokens, generatesCss, listSourceFiles, readSource, report, UI_ROOT } from './tokens'

const require = createRequire(import.meta.url)
const tailwindDir = dirname(require.resolve('tailwindcss/package.json'))

// (the theme UI ends with: the role tokens, the brand and status base colours, gentl's breakpoints, `focus-ring`)
const roleTokens = readFileSync(join(UI_ROOT, 'app/css/theme.css'), 'utf8')
  .replace(/^:root \{/m, '@theme {')

const breakpoints = Object.entries(BREAKPOINTS)
  .map(([name, px]) => `--breakpoint-${name}: ${px / 16}rem;`)
  .join('\n')

const entry = `
@import 'tailwindcss';
${roleTokens}
@theme {
  --color-primary: #075985;
  --color-secondary: #b6006b;
  --color-tertiary: #6bb600;
  --color-darker: #121212;
  --color-positive: #15803d;
  --color-warning: #b45309;
  --color-info: #0369a1;
  ${breakpoints}
}
@utility focus-ring { outline: 2px solid var(--color-focus); outline-offset: 2px; }
@utility focus-ring-inset { outline: 2px solid var(--color-focus); outline-offset: -2px; }
`

const tailwind = await compile(entry, {
  base: UI_ROOT,
  loadStylesheet: async (id: string, base: string) => {
    const path = id === 'tailwindcss' ? join(tailwindDir, 'index.css') : join(base, id)

    return { path, base: dirname(path), content: readFileSync(path, 'utf8') }
  },
})

// (each class built alone, once: the output grows only when Tailwind knows it)
const verdicts = new Map<string, boolean>()
let size = tailwind.build([]).length

function tailwindBuilds(token: string) {
  if (!verdicts.has(token)) {
    const next = tailwind.build([token]).length

    verdicts.set(token, next > size)
    size = next
  }

  return verdicts.get(token)
}

const ATTRIBUTIFY = /^\[[\w:-]+~?="[^"]*"\]$/

// (icons are the icon migration's, not a spelling)
const ICON = /^(?:[\w:-]*:)?i-/

// (fragments of strings that UnoCSS reads as classes: `${width}px`, `${duration}ms`, `'b'`, `'tab'`)
const FRAGMENTS = new Set(['px', 'ms', 'b', 'tab'])
const RAW = [
  { pattern: /--apply\s*:/g, name: '--apply' },
  { pattern: /\btheme\(['"]/g, name: 'theme()' },
  { pattern: /[\w\]/-]:\(/g, name: 'variant group' },
]

const uno = await createUIGenerator()
const findings = new Map<string, string[]>()
const glob = process.argv.slice(2).find(arg => !arg.startsWith('--'))

for (const file of await listSourceFiles(glob)) {
  const code = readSource(file)
  const found = new Set<string>()

  for (const { pattern, name } of RAW) {
    if (pattern.test(code)) {
      found.add(name)
    }
  }

  for (const token of await extractTokens(uno, file, classSource(file, code))) {
    if (!ATTRIBUTIFY.test(token) && !ICON.test(token) && !FRAGMENTS.has(token) && await generatesCss(uno, token) && !tailwindBuilds(token)) {
      found.add(token)
    }
  }

  if (found.size) {
    findings.set(file, [...found].sort())
  }
}

// (`app/css/legacy.css` is for apps still migrating: the layer itself never loads it)
for (const file of ['nuxt.config.ts', ...await listSourceFiles()]) {
  if (file !== 'app/css/legacy.css' && /legacy\.css/.test(readSource(file))) {
    findings.set(file, [...findings.get(file) ?? [], 'legacy.css'])
  }
}

report({
  title: 'UnoCSS-only spellings',
  findings,
  hint: 'Rewrite in Tailwind 4 spelling with the role tokens (packages/UI/docs/ui-colour-roles.md).',
})
