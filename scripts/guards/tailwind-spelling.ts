/**
 * Lists UnoCSS spellings left in the UI layer, which Tailwind 4 builds nothing for: UnoCSS-only utilities (`p-x-2`,
 * `color-red-500`, `op-50`, `w-8px`, `font-rem-12`), the legacy palette (`true-gray`, `dark-800`), the old shortcuts
 * (`flex-center`, `fit`, `text-caption`, `color-ca`), the `lt-*` breakpoint variants, variant groups (`hover:(…)`),
 * `--apply` and `theme()`. A token is listed when it looks like one of those and Tailwind 4, over the layer's theme
 * (`app/css/tailwind.css`), builds nothing for it. `app/css/legacy.css` keeps the old names for apps still migrating;
 * the layer never loads it.
 *
 *   bun packages/UI/scripts/guards/tailwind-spelling.ts [--strict] [path-glob]
 */
import process from 'node:process'
import { classSource, createTailwind, extractTokens, listSourceFiles, readSource, report } from './tokens'

/** The utility part of a token (after the last variant), without `!` */
function utilityOf(token: string) {
  let depth = 0
  let start = 0

  for (let at = 0; at < token.length; at++) {
    const char = token[at]

    if (char === '[' || char === '(') {
      depth++
    } else if (char === ']' || char === ')') {
      depth--
    } else if (char === ':' && depth === 0) {
      start = at + 1
    }
  }

  return token.slice(start).replace(/^!|!$/g, '')
}

const UNO_ONLY = [
  /^-?[pm][xytrblse]?-[xytrblse]-/, // p-x-2, m-l-4
  /^(?:color-(?!mix\(|scheme$)|op-|b-|bg-op-|text-op-)/, // color-red-500, op-50
  /^[a-z-]+-\d+(?:\.\d+)?(?:px|rem|em|vh|vw|ms|s|deg)$/, // w-8px, duration-300ms
  /^font-rem-\d+$/,
  /(?:^|-)(?:true-?gray|cool-?gray|coolGray)(?:-|$)/,
  /-(?:dark|light)(?:-\d{2,3})?(?:\/\d+)?$/, // bg-dark-800
  /^(?:flex-center|text-caption|text-subtitle|border-custom|color-ca)$/,
  /^(?:bg|border|outline|text|fill|stroke|ring|shadow|from|via|to|divide|placeholder|caret|accent|decoration)-negative(?:\/\d+)?$/,
]
// (icons are `i-<collection>:<name>`; a class the file's own styles define is the component's)
const ICON = /^(?:[\w-]+:)*i-[\w-]+:/
/** Whether the token is the whole value of an attribute other than `class` (`data-cy="color-picker"`) */
function isOtherAttribute(code: string, token: string) {
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

  return new RegExp(`\\s(?!:?class=)[\\w:@.-]+="${escaped}"`).test(code)
}

const LT_VARIANT = /(?:^|:)lt-[\w-]+:/
const RAW = [
  { pattern: /--apply\s*:/g, name: '--apply' },
  { pattern: /\btheme\(['"]/g, name: 'theme()' },
  { pattern: /[\w\]/-]:\((?![?^[])/g, name: 'variant group' },
]

const tailwind = await createTailwind()
const findings = new Map<string, string[]>()
const pattern = process.argv.slice(2).find(arg => !arg.startsWith('--'))

for (const file of await listSourceFiles(pattern)) {
  if (file === 'app/css/legacy.css') {
    continue
  }

  const code = readSource(file)
  const found = new Set<string>()

  for (const { pattern, name } of RAW) {
    if (pattern.test(code)) {
      found.add(name)
    }
  }

  // (a stylesheet holds selectors and declarations, not classes: only `--apply` and `theme()` count there)
  const tokens = /\.s?css$/.test(file) ? [] : extractTokens(classSource(file, code))

  for (const token of tokens) {
    const utility = utilityOf(token)

    if (ICON.test(token) || code.includes(`.${token}`) || isOtherAttribute(code, token)) {
      continue
    }

    if ((LT_VARIANT.test(token) || UNO_ONLY.some(rule => rule.test(utility))) && !tailwind.builds(token)) {
      found.add(token)
    }
  }

  if (found.size) {
    findings.set(file, [...found].sort())
  }
}

report({
  title: 'UnoCSS spellings',
  findings,
  hint: 'Rewrite in Tailwind 4 spelling with the role tokens (packages/UI/docs/ui-colour-roles.md).',
})
