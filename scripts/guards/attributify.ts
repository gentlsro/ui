/**
 * Lists UnoCSS attributify use in the UI layer (`<div flex="~ col" p="x-2">`): every attribute UnoCSS would turn into
 * CSS, read by the generator with the layer's own config, so plain HTML attributes are not counted. Attributify does
 * not exist in Tailwind 4; the component families move these into `class` by hand.
 *
 * Report-only until the families are done; `--strict` fails on any use (then `presetAttributify` leaves the layer).
 *   bun packages/UI/scripts/guards/attributify.ts [--strict]
 */
import { createUIGenerator, extractTokens, generatesCss, listSourceFiles, readSource, report } from './tokens'

const ATTRIBUTIFY = /^\[([\w:-]+)~?="[^"]*"\]$/

// (HTML and ARIA attributes that happen to share a utility's name: `<Btn disabled>` matches the `disabled` shortcut,
// `hidden` the display utility. They go with the element, not with attributify)
const HTML_ATTRIBUTES = new Set(['disabled', 'hidden', 'readonly', 'required', 'checked', 'open', 'inert', 'role'])

function isAttributify(token: string) {
  const name = token.match(ATTRIBUTIFY)?.[1]

  return !!name && !HTML_ATTRIBUTES.has(name) && !name.startsWith('aria-') && !name.startsWith('data-')
}

const uno = await createUIGenerator()
const findings = new Map<string, string[]>()

for (const file of await listSourceFiles('app/**/*.vue')) {
  const template = readSource(file).match(/<template[\s\S]*<\/template>/)?.[0]

  if (!template) {
    continue
  }

  const uses: string[] = []

  for (const token of await extractTokens(uno, file, template)) {
    if (isAttributify(token) && await generatesCss(uno, token)) {
      uses.push(token)
    }
  }

  if (uses.length) {
    findings.set(file, uses.sort())
  }
}

report({
  title: 'Attributify uses',
  findings,
  hint: 'Move each into `class` (Tailwind 4 spelling); see packages/UI/AGENTS.md.',
})
