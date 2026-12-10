/**
 * Rewrites the old `ui` callbacks as 3.0's class maps (migration guide, "`ui` is a map of class strings"):
 *
 *   <Menu :ui="{ contentClass: ({ defaults }) => `${defaults.all} gap-2 !p-0` }" />
 *     →
 *   <Menu :ui="{ content: 'gap-2 p-0!' }" />
 *
 * A callback converts when its body is built from `defaults.all` / `defaults.base` and classes: a string, a template
 * literal or an array (other values in it stay as `${…}`). The key takes its slot's name: the renames the guide lists,
 * else the key without `Class`, checked against the component's `tv()` slots. `defaults.all` alone drops the key.
 * The classes are respelled for Tailwind 4 (`p-x-2`, variant groups); one that builds nothing stays and is listed.
 *
 * The component is the element a `:ui` sits on, or the `*Props` object a `ui` sits in (`menuProps: { ui }` → Menu). A
 * `ui` whose component has no class map (an app component that passes it on), a `*Style` callback, a callback that reads
 * `defaults` otherwise, or a key with no matching slot stays as it is and is listed for hand review. So are the
 * state hooks a converted class still names (`[&.is-open]:…`, `.placement--bottom`): 3.0 has data attributes instead.
 * Dry run by default: prints the report; `--write` saves.
 *
 *   bun packages/UI/scripts/codemods/ui-class-map.ts [--write] [--report <file>] [--css <file>]... <dir or file>...
 */
import { readFileSync, statSync, writeFileSync } from 'node:fs'
import { glob } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'
import process from 'node:process'
import { babelParse, MagicString, parse } from 'vue/compiler-sfc'
import { createBuilds, expandGroups, splitVariants, toTailwind, UI_ROOT } from './tailwind-spelling.lib.ts'

// SECTION Arguments
const args = process.argv.slice(2)
const write = args.includes('--write')
const valued = new Set(['--report', '--css'])
const optionValues = (name: string) => args.flatMap((arg, index) => arg === name && args[index + 1] ? [args[index + 1]!] : [])
const reportFile = optionValues('--report')[0]
const cssFiles = optionValues('--css').map(file => resolve(file))
const targets = args.filter((arg, index) => !arg.startsWith('--') && !valued.has(args[index - 1] ?? ''))

if (!targets.length) {
  console.error('Usage: ui-class-map.ts [--write] [--report <file>] [--css <file>]... <dir or file>...')
  process.exit(1)
}
// !SECTION

const builds = await createBuilds(cssFiles)

// AST nodes from Babel, walked by shape
type Node = { type: string, start: number, end: number, [key: string]: any }

// SECTION Slots
/** Each theme's slots (`menu` → base, overlay, …), from the UI layer's `*.theme.ts` */
const themeSlots = new Map<string, Set<string>>()

for await (const file of glob('app/**/*.theme.ts', { cwd: UI_ROOT })) {
  const source = readFileSync(join(UI_ROOT, file), 'utf8')
  const ast = babelParse(source, { sourceType: 'module', plugins: ['typescript'] })

  for (const statement of ast.program.body as Node[]) {
    const declaration = statement.type === 'ExportNamedDeclaration' ? statement.declaration : undefined
    const declarator = declaration?.type === 'VariableDeclaration' ? declaration.declarations[0] : undefined
    const name = declarator?.id?.name as string | undefined
    const slots = declarator?.init?.arguments?.[0]?.properties?.find((property: Node) => property.key?.name === 'slots')

    if (name?.endsWith('Theme') && slots?.value?.type === 'ObjectExpression') {
      themeSlots.set(name.slice(0, -'Theme'.length), new Set(slots.value.properties.map((property: Node) => property.key.name ?? property.key.value)))
    }
  }
}

/** Components whose map spans several themes */
const COMPONENT_THEMES: Record<string, string[]> = {
  selector: ['selector', 'inputWrapper'],
  menuProxy: ['menu', 'dialog'],
  menuConfirmation: ['menuConfirmation', 'menu', 'dialog'],
}

/** Slots a component's map has beyond its themes' (Form's controls) */
const EXTRA_SLOTS: Record<string, string[]> = {
  form: ['submitWrapper', 'submit', 'cancel', 'hint', 'editWrapper', 'edit'],
}

/**
 * The components the migration guide lists as taking a class map. A theme file alone does not say so: Btn has one and
 * still takes the callbacks
 */
const CLASS_MAP_COMPONENTS = new Set(['badge', 'breadcrumbs', 'buttonGroup', 'checkbox', 'chip', 'collapse', 'crudBtns', 'crudEditBtn', 'datePicker', 'dialog', 'draggableContainer', 'field', 'form', 'heading', 'inputLabel', 'inputWrapper', 'keyboardShortcut', 'list', 'loader', 'menu', 'menuConfirmation', 'menuProxy', 'miniCard', 'notifications', 'notificationRow', 'numberInputStep', 'pageTitle', 'pageWrapper', 'pivot', 'progressBar', 'queryBuilder', 'radio', 'scrollArea', 'section', 'selector', 'separator', 'skeleton', 'stepper', 'table', 'tabs', 'toggle', 'tooltip', 'tree', 'treeDms', 'virtualScroller', 'yearMonthSelector'])

function slotsOf(component: string) {
  const camel = component.replace(/-(\w)/g, (_, char: string) => char.toUpperCase()).replace(/^\w/, char => char.toLowerCase())
  // (the inputs and Field take InputWrapper's map)
  const name = camel === 'field' || (!themeSlots.has(camel) && /(?:Input|^textArea)$/.test(camel)) ? 'inputWrapper' : camel

  if (!CLASS_MAP_COMPONENTS.has(name)) {
    return
  }

  const themes = COMPONENT_THEMES[name] ?? [name]
  const slots = [...themes.flatMap(theme => [...themeSlots.get(theme) ?? []]), ...EXTRA_SLOTS[name] ?? []]

  return slots.length ? { name, slots: new Set(slots) } : undefined
}

/** The guide's renames that are more than a dropped `Class` */
const RENAMES: Record<string, Record<string, string>> = {
  '*': { containerClass: 'base' },
  'menu': { menuClass: 'base', overlayClass: 'overlay' },
  'dialog': { backdropClass: 'overlay', wrapperClass: 'wrapper', dialogClass: 'base' },
  'menuProxy': { menuClass: 'base', overlayClass: 'overlay', backdropClass: 'overlay', wrapperClass: 'wrapper', dialogClass: 'base' },
  'menuConfirmation': { menuClass: 'base', overlayClass: 'overlay', backdropClass: 'overlay', wrapperClass: 'wrapper', dialogClass: 'base', confirmBtnClass: 'confirmBtn', confirmationTextClass: 'confirmationText' },
  'tooltip': { arrowClass: 'arrow' },
  'crudEditBtn': { wrapperClass: 'base', btnClass: 'btn' },
  'keyboardShortcut': { wrapperClass: 'key', iconClass: 'icon' },
  'yearMonthSelector': { pickerIconClass: 'pickerIcon' },
  'treeDms': { labelClass: 'label' },
  'inputWrapper': { wrapperClass: 'base', inputContainerClass: 'body', inputInnerContainerClass: 'field', inputClass: 'control' },
  'selector': { wrapperClass: 'base', inputContainerClass: 'body', inputInnerContainerClass: 'field', inputClass: 'control' },
}

function slotFor(component: { name: string, slots: Set<string> }, key: string) {
  const slot = RENAMES[component.name]?.[key] ?? RENAMES['*']![key] ?? key.replace(/Class$/, '')

  return component.slots.has(slot) ? slot : undefined
}
// !SECTION

// SECTION Classes
/** The classes in Tailwind 4 spelling, and the ones that build nothing (kept as they are) */
function respellClasses(list: string) {
  const missing: string[] = []
  const classes = expandGroups(list).map(token => {
    const { variants, utility } = splitVariants(token.replace(/^!/, ''))
    const found = toTailwind(`${variants}${token.startsWith('!') ? '!' : ''}${utility}`, builds)

    if (!found) {
      missing.push(token)
    }

    return found ?? token
  })

  return { classes: classes.join(' '), missing }
}
// !SECTION

// SECTION Values
type Part = { text: string } | { code: string }

/** The callback's name for `defaults` (`({ defaults: dialogDefaults })`), set per callback */
let defaultsName = 'defaults'

const isDefaults = (node: Node) => node.type === 'MemberExpression' && node.object.name === defaultsName && ['all', 'base'].includes(node.property.name)

/** The body's classes and kept expressions, or `undefined` when it reads `defaults` otherwise */
function partsOf(body: Node, source: string): Part[] | undefined {
  const code = (node: Node) => source.slice(node.start, node.end)

  if (isDefaults(body)) {
    return []
  }

  if (body.type === 'StringLiteral') {
    return [{ text: body.value }]
  }

  if (body.type === 'TemplateLiteral') {
    return body.quasis.flatMap((quasi: Node, index: number) => {
      const expression = body.expressions[index] as Node | undefined
      const parts: Part[] = [{ text: quasi.value.cooked }]

      if (expression && !isDefaults(expression)) {
        parts.push({ code: code(expression) })
      }

      return parts
    })
  }

  if (body.type === 'ArrayExpression') {
    const parts: Part[] = []

    for (const element of body.elements as Node[]) {
      if (isDefaults(element)) {
        continue
      }

      const inner = partsOf(element, source)

      if (inner) {
        parts.push(...inner, { text: ' ' })
      } else {
        parts.push({ code: `${code(element)} || ''` }, { text: ' ' })
      }
    }

    return parts
  }
}

function usesDefaults(node: Node, source: string) {
  return /\bdefaults\b/.test(source.slice(node.start, node.end))
}

/** The class-map value for a callback body, `null` when it adds nothing to the defaults */
function convertBody(body: Node, source: string) {
  const parts = partsOf(body, source)

  if (!parts || parts.some(part => 'code' in part && new RegExp(`\\b${defaultsName}\\b`).test(part.code))) {
    return
  }

  const missing: string[] = []
  // (classes respelled per static run; `${…}` kept between them)
  const pieces = parts.map(part => {
    if ('code' in part) {
      return { code: part.code }
    }

    const respelled = respellClasses(part.text)
    missing.push(...respelled.missing)

    return { text: respelled.classes }
  })
  const text = pieces.map(piece => 'code' in piece ? `\${${piece.code}}` : piece.text).filter(Boolean).join(' ').trim()

  if (!text) {
    return { value: null, missing }
  }

  const dynamic = pieces.some(piece => 'code' in piece)

  return { value: dynamic || text.includes('\'') ? `\`${text}\`` : `'${text}'`, missing }
}
// !SECTION

// SECTION Rewriting
const review: string[] = []
let converted = 0

/** Rewrites the callbacks of one `ui` object for `component` (`undefined`: not a component with a class map) */
function rewriteUi(object: Node, component: string | undefined, source: string, edits: MagicString, offset: number, where: (at: number) => string) {
  const target = component ? slotsOf(component) : undefined

  for (const property of object.properties as Node[]) {
    const key = property.key?.name ?? property.key?.value as string | undefined
    const value = property.value as Node | undefined

    if (!key || !value) {
      continue
    }

    const isCallback = value.type === 'ArrowFunctionExpression' && usesDefaults(value, source)

    if (!isCallback && !key.endsWith('Class')) {
      continue
    }

    if (key.endsWith('Style')) {
      review.push(`${where(property.start)}  ${key}: *Style has no class-map replacement`)
      continue
    }

    if (!target) {
      review.push(`${where(property.start)}  ${key} on ${component ?? 'an unknown component'}: no class map to check the key against`)
      continue
    }

    const slot = slotFor(target, key)

    if (!slot) {
      review.push(`${where(property.start)}  ${key} on ${component}: no matching slot (${[...target.slots].join(', ')})`)
      continue
    }

    const pattern = value.params?.[0]
    defaultsName = pattern?.type === 'ObjectPattern'
      ? pattern.properties.find((item: Node) => item.key?.name === 'defaults')?.value?.name ?? 'defaults'
      : 'defaults'
    const body = value.type === 'ArrowFunctionExpression' ? value.body as Node : value
    const result = value.type === 'ArrowFunctionExpression' ? convertBody(body, source) : { value: source.slice(value.start, value.end), missing: [] }

    if (!result) {
      review.push(`${where(property.start)}  ${key} on ${component}: the callback reads defaults otherwise`)
      continue
    }

    const start = offset + property.start
    const end = offset + property.end

    if (result.value === null) {
      // (with its trailing comma)
      const after = source.slice(property.end).match(/^\s*,/)?.[0].length ?? 0
      edits.remove(start, end + after)
    } else {
      edits.overwrite(start, end, `${slot}: ${result.value}`)
    }

    converted++

    if (result.missing.length) {
      review.push(`${where(property.start)}  ${slot} on ${component}: builds nothing, kept: ${result.missing.join(' ')}`)
    }

    if (value.type === 'ArrowFunctionExpression' && !usesDefaults(value, source)) {
      review.push(`${where(property.start)}  ${slot} on ${component}: the callback replaced every default, the map now adds to them`)
    }

    const hooks = result.value?.match(/\.(?:is|has|placement|variant)-[\w-]+/g)
    if (hooks) {
      review.push(`${where(property.start)}  ${slot} on ${component}: state hook classes (now data attributes): ${[...new Set(hooks)].join(' ')}`)
    }
  }
}

/** `menuProps` → `menu`, `tooltipProps` → `tooltip` */
const componentOfProps = (key: string | undefined) => key?.endsWith('Props') ? key.slice(0, -'Props'.length) : undefined

/** Every `ui: { … }` in an expression or a script, with the component its `*Props` parent names */
function walkUi(node: Node, visit: (object: Node, component: string | undefined) => void, parentKey?: string) {
  if (!node || typeof node !== 'object') {
    return
  }

  if (node.type === 'ObjectProperty' && (node.key?.name ?? node.key?.value) === 'ui' && node.value?.type === 'ObjectExpression') {
    visit(node.value, componentOfProps(parentKey))
  }

  const key = node.type === 'ObjectProperty' ? (node.key?.name ?? node.key?.value) : parentKey

  for (const [field, child] of Object.entries(node)) {
    if (['loc', 'start', 'end', 'leadingComments', 'trailingComments'].includes(field)) {
      continue
    }

    for (const item of Array.isArray(child) ? child : [child]) {
      if (item && typeof item === 'object' && typeof item.type === 'string') {
        walkUi(item, visit, node.type === 'ObjectExpression' ? parentKey : key)
      }
    }
  }
}

function lineOf(source: string, at: number) {
  return source.slice(0, at).split('\n').length
}

function rewriteScript(code: string, offset: number, fileSource: string, edits: MagicString, file: string) {
  const ast = babelParse(code, { sourceType: 'module', plugins: ['typescript'] })
  const where = (at: number) => `${relative(process.cwd(), file)}:${lineOf(fileSource, offset + at)}`

  walkUi(ast.program as Node, (object, component) => rewriteUi(object, component, code, edits, offset, where))
}

function rewriteVue(file: string, source: string, edits: MagicString) {
  const { descriptor } = parse(source, { filename: file })

  for (const block of [descriptor.script, descriptor.scriptSetup]) {
    if (block) {
      rewriteScript(block.content, block.loc.start.offset, source, edits, file)
    }
  }

  function visit(node: any) {
    for (const prop of node.props ?? []) {
      if (prop.type !== 7 || prop.name !== 'bind' || !prop.exp || prop.arg?.type !== 4) {
        continue
      }

      const name = prop.arg.content as string
      const expression = prop.exp.content as string
      const offset = prop.exp.loc.start.offset
      const where = (at: number) => `${relative(process.cwd(), file)}:${lineOf(source, offset + at)}`
      // (parenthesized, so an object literal parses as an expression)
      const ast = babelParse(`(${expression})`, { plugins: ['typescript'] })
      const root = (ast.program.body[0] as Node).expression as Node

      if (name === 'ui' && root.type === 'ObjectExpression') {
        rewriteUi(root, node.tag, `(${expression})`, edits, offset - 1, where)
      } else {
        walkUi(root, (object, component) => rewriteUi(object, component, `(${expression})`, edits, offset - 1, where), componentOfProps(name.replace(/-(\w)/g, (_, char: string) => char.toUpperCase())))
      }
    }

    for (const child of node.children ?? []) {
      visit(child)
    }
  }

  if (descriptor.template?.ast) {
    visit(descriptor.template.ast)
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

  for await (const file of glob('**/*.{vue,ts}', { cwd: path, exclude: name => ['node_modules', '.nuxt', '.output', 'dist'].includes(name) || name.endsWith('.d.ts') })) {
    files.push(resolve(path, file))
  }

  return files
}

let changedFiles = 0

for (const file of (await Promise.all(targets.map(listFiles))).flat()) {
  const source = readFileSync(file, 'utf8')

  if (!/\bdefaults\b|Class\b/.test(source) || !/\bui\b/.test(source)) {
    continue
  }

  const edits = new MagicString(source)

  try {
    if (file.endsWith('.vue')) {
      rewriteVue(file, source, edits)
    } else {
      rewriteScript(source, 0, source, edits, file)
    }
  } catch (error) {
    review.push(`${relative(process.cwd(), file)}  not parsed: ${(error as Error).message}`)
    continue
  }

  if (edits.hasChanged()) {
    changedFiles++

    if (write) {
      writeFileSync(file, edits.toString())
    }
  }
}
// !SECTION

const report = [`${converted} ui keys converted in ${changedFiles} files${write ? '' : ' (dry run)'}, ${review.length} left for review`, '', ...review].join('\n')

if (reportFile) {
  writeFileSync(reportFile, `${report}\n`)
}

console.log(report)
