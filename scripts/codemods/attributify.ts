/**
 * Moves UnoCSS attributify attributes into `class`, in Tailwind 4 spelling:
 *
 *   <div flex="~ col" p="x-2" truncate>   →   <div class="flex flex-col px-2 truncate">
 *   <Btn color="white" m="l-2" />         →   <Btn class="text-white ml-2" />
 *
 * An attribute moves only when every class it spells builds in Tailwind 4 (over the UI theme, its legacy names and the
 * stylesheets given with `--css`), after rewriting UnoCSS-only spellings (`p-x-2`, `color-red-500`, `op-50`, `w-8px`,
 * `font-rem-14`, `lt-md:`). On a component it moves only when the component declares no prop of that name (`<Btn
 * align="left">` stays); a component whose props can't be read, or a value that does not build, is listed for hand
 * review and left as it is. A bare attribute (`truncate`) moves on a native element, or on a component without that prop.
 * Dry run by default: prints the report; `--write` saves.
 *
 *   bun packages/UI/scripts/codemods/attributify.ts [--write] [--report <file>] [--css <file>]... \
 *     [--components <dir>]... <dir or file>...
 *
 * `--components` adds directories to search for component sources (the targets and the UI layer are always searched).
 */
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { glob } from 'node:fs/promises'
import { basename, dirname, join, relative, resolve } from 'node:path'
import process from 'node:process'
import { parse } from 'vue/compiler-sfc'
import { createBuilds, splitVariants, toTailwind, UI_ROOT } from './tailwind-spelling.lib.ts'

// SECTION Arguments
const args = process.argv.slice(2)
const write = args.includes('--write')
const valued = new Set(['--report', '--css', '--components'])
const optionValues = (name: string) => args.flatMap((arg, index) => arg === name && args[index + 1] ? [args[index + 1]!] : [])
const reportFile = optionValues('--report')[0]
const cssFiles = optionValues('--css').map(file => resolve(file))
const componentDirs = optionValues('--components').map(dir => resolve(dir))
const targets = args.filter((arg, index) => !arg.startsWith('--') && !valued.has(args[index - 1] ?? ''))

if (!targets.length) {
  console.error('Usage: attributify.ts [--write] [--report <file>] [--css <file>]... [--components <dir>]... <dir or file>...')
  process.exit(1)
}
// !SECTION

// SECTION Tailwind
const builds = await createBuilds(cssFiles)
// !SECTION

// SECTION Spelling
/** Attribute names that are utility roots, so a value of theirs that does not build is worth a look */
const UTILITY_ROOTS = new Set(['p', 'm', 'w', 'h', 'min-w', 'max-w', 'min-h', 'max-h', 'size', 'bg', 'text', 'font', 'color', 'c', 'flex', 'grid', 'gap', 'border', 'b', 'rounded', 'leading', 'overflow', 'items', 'justify', 'self', 'order', 'col', 'row', 'z', 'opacity', 'op', 'shadow', 'cursor', 'top', 'left', 'right', 'bottom', 'inset', 'pos', 'position', 'translate', 'rotate', 'scale', 'transition', 'duration', 'ease', 'outline', 'ring', 'place', 'content', 'space', 'divide', 'whitespace', 'break', 'tracking', 'decoration', 'underline', 'object', 'aspect', 'columns', 'display', 'select', 'pointer-events', 'transform', 'animate', 'fill', 'stroke'])

/**
 * The classes an attributify attribute spells (`p="x-2 hover:y-1"` → `px-2 hover:py-1`, `flex="~ col"` → `flex
 * flex-col`, `truncate` → `truncate`), or `undefined` when one of them does not build
 */
function classesOf(name: string, value: string | undefined) {
  const parts = value === undefined ? ['~'] : value.split(/\s+/).filter(Boolean)
  const classes: string[] = []

  for (const part of parts) {
    // (`!dark:black`: UnoCSS takes the `!` before the variants too)
    const { variants, utility } = splitVariants(part.replace(/^!/, ''))
    const important = part.startsWith('!') || utility.startsWith('!') ? '!' : ''
    const rest = utility.replace(/^!/, '')
    // (a part may also be a whole utility of its own, as UnoCSS reads it: `flex="~ items-center gap-2"`)
    const spellings = rest === '~'
      ? [`${variants}${important}${name}`]
      : [
          `${variants}${important}${name}-${rest}`,
          `${variants}${important}${name}${rest}`,
          // (only under a utility's own name: `enter-active-class="opacity-0"` is no attributify)
          ...UTILITY_ROOTS.has(name) ? [`${variants}${important}${rest}`] : [],
        ]
    const found = spellings.map(spelling => toTailwind(spelling, builds)).find(Boolean)

    if (!found) {
      return
    }

    classes.push(found)
  }

  return classes.length ? classes : undefined
}
// !SECTION

// SECTION Component props
/** HTML and ARIA attributes that share a utility's name: they go with the element */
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
  'name',
  'type',
  'style',
  'id',
  'title',
  'alt',
  'src',
  'href',
  'for',
  'value',
  'placeholder',
  'tabindex',
  'list',
  'span',
  'start',
  'wrap',
  'dir',
  'lang',
  'slot',
  'is',
  'key',
  'ref',
  'class',
])

async function listVueFiles(target: string) {
  if (statSync(target).isFile()) {
    return [target]
  }

  const files: string[] = []

  for await (const file of glob('**/*.vue', { cwd: target, exclude: name => name === 'node_modules' || name.startsWith('.') })) {
    files.push(join(target, file))
  }

  return files
}

const componentFiles = new Map<string, string>()

for (const dir of [join(UI_ROOT, 'app/components'), ...componentDirs, ...targets]) {
  for (const file of existsSync(dir) ? await listVueFiles(dir) : []) {
    const name = basename(file, '.vue')

    if (!componentFiles.has(name)) {
      componentFiles.set(name, resolve(file))
    }
  }
}

/** The directory `~` stands for: the `app` folder of the closest layer (the folder with a `nuxt.config`) */
function srcDirOf(file: string) {
  let dir = dirname(file)

  while (dir !== dirname(dir)) {
    if (['ts', 'js', 'mjs'].some(ext => existsSync(join(dir, `nuxt.config.${ext}`)))) {
      return join(dir, 'app')
    }

    dir = dirname(dir)
  }
}

function resolveImport(from: string, specifier: string) {
  const base = specifier.startsWith('.')
    ? resolve(dirname(from), specifier)
    : specifier.startsWith('#layers/ui/')
      ? join(UI_ROOT, specifier.slice('#layers/ui/'.length))
      : specifier.startsWith('#layers/utilities/')
        ? join(UI_ROOT, '../Utilities', specifier.slice('#layers/utilities/'.length))
        : /^[~@]\//.test(specifier) && srcDirOf(from)
          ? join(srcDirOf(from)!, specifier.slice(2))
          : undefined

  return base && ['', '.ts', '.d.ts', '/index.ts', '.vue'].map(ext => `${base}${ext}`).find(path => existsSync(path) && statSync(path).isFile())
}

/** The code without its comments (their `<`, `{` and quotes would unbalance the brackets) */
function stripComments(code: string) {
  return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\w])\/\/.*$/gm, '$1')
}

/** The text between a bracket at `start` and its partner */
function bracketed(text: string, start: number) {
  const open = text[start]!
  const close = ({ '{': '}', '<': '>', '(': ')' } as Record<string, string>)[open]!
  let depth = 0

  for (let index = start; index < text.length; index++) {
    if (text[index] === open) {
      depth++
    } else if (text[index] === close && text[index - 1] !== '=') {
      depth--

      if (!depth) {
        return text.slice(start + 1, index)
      }
    }
  }
}

/** Splits a type expression at its top-level `&` / `|` / `,` */
function splitTopLevel(text: string, separators: string) {
  const parts: string[] = []
  let depth = 0
  let last = 0

  for (let index = 0; index < text.length; index++) {
    const char = text[index]!

    if ('{<(['.includes(char)) {
      depth++
    } else if ('}>)]'.includes(char) && text[index - 1] !== '=') {
      depth--
    } else if (!depth && separators.includes(char)) {
      parts.push(text.slice(last, index))
      last = index + 1
    }
  }

  parts.push(text.slice(last))

  return parts.map(part => part.trim()).filter(Boolean)
}

/** The top-level keys of an object type or literal body */
function objectKeys(body: string) {
  const keys = new Set<string>()
  let depth = 0
  let lineStart = true
  let index = 0

  while (index < body.length) {
    const char = body[index]!

    if ('{<(['.includes(char)) {
      depth++
    } else if ('}>)]'.includes(char) && body[index - 1] !== '=') {
      depth--
    }

    if (!depth && lineStart) {
      const key = body.slice(index).match(/^\s*(?:readonly\s+)?['"]?([\w-]+)['"]?\??\s*[:(]/)

      if (key) {
        keys.add(key[1]!)
      }
    }

    lineStart = !depth && (char === '\n' || char === ';' || char === ',' || char === '{')
    index++
  }

  return keys
}

/** The prop names of a type expression, or `undefined` when a part of it can't be read */
function typeKeys(type: string, file: string, code: string, seen = new Set<string>()): Set<string> | undefined {
  type = type.trim()

  const union = splitTopLevel(type, '&|')
  if (union.length > 1) {
    const sets = union.map(part => typeKeys(part, file, code, seen))

    return sets.every(Boolean) ? new Set(sets.flatMap(set => [...set!])) : undefined
  }

  if (type.startsWith('{')) {
    return objectKeys(bracketed(type, 0) ?? '')
  }

  const generic = type.match(/^(\w+)\s*</)
  const genericArgs = generic ? splitTopLevel(bracketed(type, type.indexOf('<')) ?? '', ',') : []

  if (generic && ['Pick', 'Omit', 'Partial', 'Required', 'Readonly'].includes(generic[1]!)) {
    const inner = typeKeys(genericArgs[0] ?? '', file, code, seen)
    const literal = new Set([...(genericArgs[1] ?? '').matchAll(/['"]([\w-]+)['"]/g)].map(match => match[1]!))

    if (generic[1] === 'Pick') {
      return literal
    }

    if (generic[1] === 'Omit') {
      return inner && new Set([...inner].filter(key => !literal.has(key)))
    }

    return inner
  }

  const name = (generic?.[1] ?? type.match(/^(\w+)$/)?.[1])

  if (!name) {
    return
  }

  if (['IItem', 'Record', 'object'].includes(name) || seen.has(`${file}#${name}`)) {
    return new Set()
  }

  seen.add(`${file}#${name}`)

  // Declared in this file (its own generic parameters skipped: `type IBtnProps<T extends X = Y> = …`)
  const declaration = code.match(new RegExp(`\\b(interface|type)\\s+${name}\\b`))

  if (declaration) {
    let at = declaration.index! + declaration[0].length

    if (code.slice(at).trimStart().startsWith('<')) {
      const open = code.indexOf('<', at)
      at = open + (bracketed(code, open) ?? '').length + 2
    }

    if (declaration[1] === 'interface') {
      const open = code.indexOf('{', at)
      const heritage = code.slice(at, open).match(/extends\s+([\s\S]+)/)?.[1]
      const keys = objectKeys(bracketed(code, open) ?? '')
      const parents = heritage ? splitTopLevel(heritage, ',').map(parent => typeKeys(parent, file, code, seen)) : []

      return parents.every(Boolean) ? new Set([...keys, ...parents.flatMap(set => [...set!])]) : undefined
    }

    const rest = code.slice(code.indexOf('=', at) + 1)
    const end = rest.search(/\n(?:export\s|type\s|interface\s|const\s|function\s|\/\/)/)

    return typeKeys(end === -1 ? rest : rest.slice(0, end), file, code, seen)
  }

  // Imported
  const imported = [...code.matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+['"]([^'"]+)['"]/g)]
    .find(match => match[1]!.split(',').some(item => item.trim().replace(/^type\s+/, '').split(/\s+as\s+/).pop() === name))

  // (a package's type, such as Vue's `AllowedComponentProps`: its attributes are not utilities)
  if (imported && !/^[.~@#]/.test(imported[2]!)) {
    return new Set()
  }

  const path = imported && resolveImport(file, imported[2]!)

  if (!path) {
    return
  }

  return typeKeys(type.replace(/^\w+/, name), path, stripComments(readFileSync(path, 'utf8')), seen)
}

const propsByComponent = new Map<string, Set<string> | undefined>()

/** The props a component declares (`modelValue` and `defineModel` names too), or `undefined` when they can't be read */
function componentProps(tag: string) {
  const name = tag.replace(/^Lazy/, '').replace(/-(\w)/g, (_, char: string) => char.toUpperCase()).replace(/^\w/, char => char.toUpperCase())

  if (propsByComponent.has(name)) {
    return propsByComponent.get(name)
  }

  const file = componentFiles.get(name)
  let props: Set<string> | undefined

  if (file) {
    const source = readFileSync(file, 'utf8')
    const script = stripComments(parse(source).descriptor.scriptSetup?.content ?? '')
    const code = stripComments([...source.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(match => match[1]).join('\n'))
    const typed = script.indexOf('defineProps<')
    const runtime = script.match(/defineProps\(\s*\{/)

    props = typed !== -1
      ? typeKeys(bracketed(script, typed + 'defineProps'.length) ?? '', file, code)
      : runtime
        ? objectKeys(bracketed(script, runtime.index! + runtime[0].length - 1) ?? '')
        : new Set()

    if (props) {
      for (const model of script.matchAll(/defineModel(?:<[^(]*>)?\(\s*(?:['"]([\w-]+)['"])?/g)) {
        props.add(model[1] ?? 'modelValue')
      }
    }
  }

  propsByComponent.set(name, props)

  return props
}
// !SECTION

// SECTION Rewrite
type Finding = { line: number, text: string, reason: string }
type Edit = { start: number, end: number, text: string }

const isNative = (tag: string) => /^[a-z][a-z0-9]*$/.test(tag) && !tag.includes('-')
const kebab = (name: string) => name.replace(/[A-Z]/g, char => `-${char.toLowerCase()}`)

function rewrite(file: string, source: string) {
  const ast = parse(source).descriptor.template?.ast
  const edits: Edit[] = []
  const skipped: Finding[] = []
  let moved = 0

  if (!ast) {
    return { output: source, moved, skipped }
  }

  const walk = (node: any) => {
    if (node.type === 1) {
      const native = isNative(node.tag)
      const props = native ? undefined : componentProps(node.tag)
      const classAttr = node.props.find((prop: any) => prop.type === 6 && prop.name === 'class')
      const toMove: { prop: any, classes: string[] }[] = []

      for (const prop of node.props) {
        if (prop.type !== 6 || !/^[a-z][\w-]*$/.test(prop.name) || HTML_ATTRIBUTES.has(prop.name) || /^(?:aria|data|v)-/.test(prop.name)) {
          continue
        }

        const value: string | undefined = prop.value?.content
        // (a bare attribute on a component is a boolean prop or a class)
        if (value === undefined && !native && !props) {
          continue
        }

        const classes = classesOf(prop.name, value)
        const text = source.slice(prop.loc.start.offset, prop.loc.end.offset)

        if (!classes) {
          // (only values that look like utilities are worth a look: `label="Save"` is a prop)
          if (value !== undefined && UTILITY_ROOTS.has(prop.name) && /^[\w~!:.()[\]%#$/-]+(?:\s+[\w~!:.()[\]%#$/-]+)*$/.test(value)) {
            skipped.push({ line: prop.loc.start.line, text: `<${node.tag} ${text}>`, reason: 'does not build in Tailwind 4' })
          }

          continue
        }

        if (!native) {
          if (!props) {
            skipped.push({ line: prop.loc.start.line, text: `<${node.tag} ${text}>`, reason: 'the component\'s props could not be read' })
            continue
          }

          const camel = prop.name.replace(/-(\w)/g, (_: string, char: string) => char.toUpperCase())

          if (props.has(camel) || props.has(prop.name) || props.has(kebab(prop.name))) {
            continue
          }
        }

        toMove.push({ prop, classes })
      }

      if (toMove.length) {
        moved += toMove.length
        const classes = toMove.flatMap(item => item.classes)

        for (const [index, { prop }] of toMove.entries()) {
          // (the attribute and the whitespace before it)
          let start = prop.loc.start.offset

          while (start > 0 && /\s/.test(source[start - 1]!)) {
            start--
          }

          const isFirstWithoutClass = !classAttr && index === 0
          edits.push({
            start,
            end: prop.loc.end.offset,
            text: isFirstWithoutClass ? `${source.slice(start, prop.loc.start.offset)}class="${classes.join(' ')}"` : '',
          })
        }

        if (classAttr) {
          const current = classAttr.value?.content ?? ''
          const merged = [...new Set([...current.split(/\s+/).filter(Boolean), ...classes])].join(' ')

          edits.push({ start: classAttr.loc.start.offset, end: classAttr.loc.end.offset, text: `class="${merged}"` })
        }
      }
    }

    node.children?.forEach(walk)
    node.branches?.forEach(walk)
  }

  walk(ast)

  let output = source

  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    output = output.slice(0, edit.start) + edit.text + output.slice(edit.end)
  }

  return { output, moved, skipped }
}
// !SECTION

const report: string[] = []
let movedTotal = 0
let changedFiles = 0
let skippedTotal = 0

for (const target of targets) {
  for (const file of await listVueFiles(target)) {
    const source = readFileSync(file, 'utf8')
    const { output, moved, skipped } = rewrite(file, source)
    const name = relative(process.cwd(), file)

    if (moved || skipped.length) {
      report.push(name)
      if (moved) {
        report.push(`  moved   ${moved} attribute(s)`)
      }
      report.push(...skipped.map(item => `  REVIEW  ${item.line}: ${item.text}: ${item.reason}`))
    }

    if (output !== source) {
      changedFiles++

      if (write) {
        writeFileSync(file, output)
      }
    }

    movedTotal += moved
    skippedTotal += skipped.length
  }
}

const unreadable = [...propsByComponent].filter(([, props]) => !props).map(([name]) => name)
report.push(
  '',
  `${movedTotal} attributes moved into class in ${changedFiles} files, ${skippedTotal} left for hand review.`,
  unreadable.length ? `Components whose props could not be read: ${unreadable.sort().join(', ')}` : '',
  write ? '' : 'Dry run: pass --write to save.',
)

if (reportFile) {
  writeFileSync(reportFile, `${report.join('\n')}\n`)
}

console.log(report.slice(-4).join('\n'))
