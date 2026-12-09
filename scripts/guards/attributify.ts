/**
 * Lists attributes left from UnoCSS attributify in the UI layer (`<div flex="~ col" p="x-2">`, `<span truncate>`).
 * Tailwind 4 has no attributify, so such an attribute styles nothing: move it into `class`. An attribute counts when
 * Tailwind 4 builds the classes it spells (`p="x-2"` → `px-2`, `flex="~ col"` → `flex flex-col`); a bare attribute
 * (`truncate`) counts on a native element only, since on a component it is a prop.
 *
 *   bun packages/UI/scripts/guards/attributify.ts [--strict]
 */
import { createTailwind, listSourceFiles, readSource, report } from './tokens'

// (HTML and ARIA attributes that share a utility's name: they go with the element)
const HTML_ATTRIBUTES = new Set([
  'size',
  'disabled',
  'hidden',
  'readonly',
  'required',
  'checked',
  'open',
  'inert',
  'role',
  'contents',
  'table',
  'rows',
  'cols',
  'width',
  'height',
  'fill',
  'stroke',
  'border',
])
const TAG = /<([a-z][\w.-]*)(\s[^<>]*?)\/?>/gi
// (every attribute in turn, its value whole, so words inside a bound value are not read as attributes)
const ATTRIBUTE = /([^\s=/]+)(?:="([^"]*)"|='([^']*)')?/g

/**
 * The spellings each part of an attributify value can stand for: `p="x-2 hover:y-1"` → `p-x-2` or `px-2`, …;
 * `flex="~"` → `flex`
 */
function classesOf(name: string, value: string) {
  return value.split(/\s+/).filter(Boolean).map(part => {
    const at = part.lastIndexOf(':')
    const variants = part.slice(0, at + 1)
    const rest = part.slice(at + 1)

    return rest === '~' ? [`${variants}${name}`] : [`${variants}${name}-${rest}`, `${variants}${name}${rest}`]
  })
}

const tailwind = await createTailwind()
const findings = new Map<string, string[]>()

for (const file of await listSourceFiles('app/**/*.vue')) {
  const template = readSource(file).match(/<template[\s\S]*<\/template>/)?.[0]

  if (!template) {
    continue
  }

  const uses = new Set<string>()

  for (const [, tag, attributes] of template.matchAll(TAG)) {
    const native = /^[a-z]+$/.test(tag!)

    for (const [match, name, double, single] of attributes!.matchAll(ATTRIBUTE)) {
      const value = double ?? single

      if (!/^[a-z][\w-]*$/.test(name!) || HTML_ATTRIBUTES.has(name!) || name!.startsWith('aria-') || name!.startsWith('data-')) {
        continue
      }

      const classes = value === undefined ? (native ? [[name!]] : []) : classesOf(name!, value)

      if (classes.length && classes.every(spellings => spellings.some(token => tailwind.builds(token)))) {
        uses.add(`<${tag} ${match}>`)
      }
    }
  }

  if (uses.size) {
    findings.set(file, [...uses].sort())
  }
}

report({
  title: 'Attributify leftovers',
  findings,
  hint: 'Move each into `class` (Tailwind 4 has no attributify); see packages/UI/AGENTS.md.',
})
