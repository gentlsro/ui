/**
 * Expands `@apply` in styles into the plain CSS Tailwind 4 builds for it, as the migration guide asks ("no `--apply`,
 * write plain CSS"). Tailwind 4 does not process `<style lang="scss">`, so an `@apply` there reaches the browser as it
 * is and does nothing; in a plain `<style>` it fails the build without an `@reference`.
 *
 *   .row { @apply flex gap-2 p-x-3 hover:bg-red-500; }
 *     →
 *   .row {
 *     display: flex;
 *     gap: calc(var(--spacing) * 2);
 *     padding-inline: calc(var(--spacing) * 3);
 *     &:hover {
 *       @media (hover: hover) {
 *         background-color: var(--color-red-500);
 *       }
 *     }
 *   }
 *
 * UnoCSS spellings are rewritten first (`p-x-3`, `color-ca`, `font-rem-14`, variant groups `hover:(a b)`), over the UI
 * theme, its legacy names and the stylesheets given with `--css`. A list with a class that builds nothing, or with Sass
 * in it (`$x`, `#{}`), stays as it is and is listed for hand review. Variants stay nested (`&:hover`, `@media`), which
 * Sass and native CSS nesting both read. Dry run by default: prints the report; `--write` saves.
 *
 *   bun packages/UI/scripts/codemods/apply-to-css.ts [--write] [--report <file>] [--css <file>]... <dir or file>...
 */
import { readFileSync, statSync, writeFileSync } from 'node:fs'
import { glob } from 'node:fs/promises'
import { relative, resolve } from 'node:path'
import process from 'node:process'
import { compileTailwind, createBuilds, splitVariants, tailwindEntry, toTailwind } from './tailwind-spelling.lib.ts'

// SECTION Arguments
const args = process.argv.slice(2)
const write = args.includes('--write')
const valued = new Set(['--report', '--css'])
const optionValues = (name: string) => args.flatMap((arg, index) => arg === name && args[index + 1] ? [args[index + 1]!] : [])
const reportFile = optionValues('--report')[0]
const cssFiles = optionValues('--css').map(file => resolve(file))
const targets = args.filter((arg, index) => !arg.startsWith('--') && !valued.has(args[index - 1] ?? ''))

if (!targets.length) {
  console.error('Usage: apply-to-css.ts [--write] [--report <file>] [--css <file>]... <dir or file>...')
  process.exit(1)
}
// !SECTION

const builds = await createBuilds(cssFiles)

// SECTION Spelling
/** Splits at whitespace outside `[]` and `()` */
function splitTopLevel(list: string) {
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
function expandGroups(list: string, prefix = ''): string[] {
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

/** The Tailwind 4 classes for an `@apply` list, or the classes that build nothing */
function spell(list: string): { classes: string[] } | { missing: string[] } {
  const classes: string[] = []
  const missing: string[] = []

  for (const token of expandGroups(list)) {
    // (UnoCSS takes `!` before the variants too: `!dark:x`)
    const { variants, utility } = splitVariants(token.replace(/^!/, ''))
    const important = token.startsWith('!') ? '!' : ''
    const found = toTailwind(`${variants}${important}${utility}`, builds)

    if (found) {
      classes.push(found)
    } else {
      missing.push(token)
    }
  }

  return missing.length ? { missing } : { classes }
}
// !SECTION

// SECTION CSS tree
type CssNode = { prelude: string, children: CssNode[] } | string

/** Tailwind's output as a tree of blocks and declarations (it has no braces or semicolons in strings) */
function parseCss(css: string) {
  let index = 0

  function block(): CssNode[] {
    const nodes: CssNode[] = []
    let buffer = ''

    while (index < css.length) {
      const char = css[index++]

      if (char === '{') {
        nodes.push({ prelude: buffer.trim(), children: block() })
        buffer = ''
      } else if (char === '}') {
        break
      } else if (char === ';') {
        nodes.push(`${buffer.trim()};`)
        buffer = ''
      } else {
        buffer += char
      }
    }

    return nodes
  }

  return block()
}

/**
 * Helper variables a plain rule has no use for: Tailwind sets them for other utilities to read, next to the property
 * itself. The border and outline styles default to `solid` (Tailwind's `@property`), so the rule says so
 */
const UNUSED_HELPER = /^--tw-(?:leading|font-weight|tracking|border-style|outline-style):/

function printCss(nodes: CssNode[], indent: string): string[] {
  return nodes.flatMap(node => {
    if (typeof node !== 'string') {
      return [`${indent}${node.prelude} {`, ...printCss(node.children, `${indent}  `), `${indent}}`]
    }

    return UNUSED_HELPER.test(node) ? [] : [`${indent}${node.replace(/var\(--tw-(?:border|outline)-style\)/g, 'solid')}`]
  })
}

/** The CSS Tailwind builds for each `.__aN` rule, nested where it was hoisted (`@media (…) { .__a1 { … } }`) */
function expansions(nodes: CssNode[], into: Map<string, CssNode[]>, ancestors: string[] = []) {
  for (const node of nodes) {
    if (typeof node === 'string') {
      continue
    }

    if (/^\.__a\d+$/.test(node.prelude)) {
      const wrapped = ancestors.reduceRight<CssNode[]>((children, prelude) => [{ prelude, children }], node.children)

      into.set(node.prelude, [...into.get(node.prelude) ?? [], ...wrapped])
    } else if (node.prelude.startsWith('@')) {
      expansions(node.children, into, [...ancestors, node.prelude])
    }
  }
}
// !SECTION

// SECTION Files
async function listFiles(target: string) {
  const path = resolve(target)

  if (statSync(path).isFile()) {
    return [path]
  }

  const files: string[] = []

  for await (const file of glob('**/*.{vue,scss,css}', { cwd: path, exclude: name => ['node_modules', '.nuxt', '.output', 'dist', '__snapshots__'].includes(name) })) {
    files.push(resolve(path, file))
  }

  return files
}

/** Where `@apply` may stand: a `.vue` file's `<style>` blocks, or a whole stylesheet */
function styleRanges(file: string, source: string) {
  if (!file.endsWith('.vue')) {
    return [[0, source.length]] as const
  }

  return [...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)]
    .map(match => [match.index! + match[0].indexOf('>') + 1, match.index! + match[0].length - '</style>'.length] as const)
}

// (the list ends at `;`, or at the `}` of its rule)
const APPLY = /^([ \t]*)@apply\s([^;{}]+);?/gm
// !SECTION

const files = (await Promise.all(targets.map(listFiles))).flat()
const lists = new Map<string, string>()
const review: string[] = []
type Site = { file: string, start: number, end: number, indent: string, key: string }
const sites: Site[] = []

for (const file of files) {
  const source = readFileSync(file, 'utf8')

  for (const [from, to] of styleRanges(file, source)) {
    for (const match of source.slice(from, to).matchAll(APPLY)) {
      const [whole, indent, rawList] = match
      const start = from + match.index!
      const line = source.slice(0, start).split('\n').length
      const where = `${relative(process.cwd(), file)}:${line}`
      // (UnoCSS reads quotes around a list, which Sass needs before a `!`: `@apply "!bg-transparent"`)
      const list = rawList!.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|\s)(["'])(.*?)\2(?=\s|$)/g, '$1$3').trim()

      // (`$x` is UnoCSS's `var(--x)`, unless the file declares a Sass `$x`)
      const sassVariable = [...list.matchAll(/\$([\w-]+)/g)].some(([, name]) => source.includes(`$${name}:`))
      if (sassVariable || /#\{|(?:^|\s)\/\//.test(list)) {
        review.push(`${where}  Sass or a comment in the list: @apply ${list}`)
        continue
      }

      const spelled = spell(list)

      if ('missing' in spelled) {
        review.push(`${where}  builds nothing: ${spelled.missing.join(' ')}`)
        continue
      }

      const key = spelled.classes.join(' ')

      if (!lists.has(key)) {
        lists.set(key, `.__a${lists.size}`)
      }

      // (without a `;`, the whitespace before the `}` stays)
      sites.push({ file, start, end: start + whole.trimEnd().length, indent: indent!, key })
    }
  }
}

// One build for every list: Tailwind applies them as it would in a stylesheet
const entry = tailwindEntry(cssFiles).replace('@import \'tailwindcss/utilities.css\';', '')
const rules = [...lists].map(([classes, selector]) => `${selector} { @apply ${classes}; }`).join('\n')
const built = new Map<string, CssNode[]>()
expansions(parseCss((await compileTailwind(`${entry}\n${rules}`)).build([])), built)

const edits = new Map<string, Site[]>()
for (const site of sites) {
  edits.set(site.file, [...edits.get(site.file) ?? [], site])
}

let expanded = 0
const helperVariables = new Set<string>()

for (const [file, fileSites] of edits) {
  let source = readFileSync(file, 'utf8')

  // (from the end, so earlier offsets hold)
  for (const site of fileSites.toReversed()) {
    const nodes = built.get(lists.get(site.key)!) ?? []
    const css = printCss(nodes, site.indent).join('\n')

    for (const [variable] of css.matchAll(/--tw-[\w-]+/g)) {
      helperVariables.add(variable)
    }

    source = `${source.slice(0, site.start)}${css}${source.slice(site.end)}`
    expanded++
  }

  if (write) {
    writeFileSync(file, source)
  }
}

const report = [
  `${expanded} @apply lists expanded in ${edits.size} files${write ? '' : ' (dry run)'}, ${review.length} left for review`,
  helperVariables.size ? `Expansions use Tailwind's helper variables (the main stylesheet must declare them): ${[...helperVariables].sort().join(' ')}` : '',
  '',
  ...review,
].join('\n')

if (reportFile) {
  writeFileSync(reportFile, `${report}\n`)
}

console.log(report)
