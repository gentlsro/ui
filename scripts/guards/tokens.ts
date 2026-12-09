import { readFileSync } from 'node:fs'
import process from 'node:process'
import { glob } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compile } from 'tailwindcss'
import { BRAND_COLORS, brandTheme } from '../../modules/tailwind/theme.ts'

/** The UI layer's root (`packages/UI`) */
export const UI_ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')

/**
 * Tailwind over the UI layer's own theme (Tailwind's theme, the brand colours, `app/css/tailwind.css`): `builds(token)`
 * tells whether a class produces CSS, each class built alone, once
 */
export async function createTailwind() {
  const require = createRequire(import.meta.url)
  const tailwindDir = dirname(require.resolve('tailwindcss/package.json'))
  const entry = [
    '@import \'tailwindcss/theme.css\' layer(theme);',
    brandTheme(BRAND_COLORS),
    '@import \'./app/css/tailwind.css\';',
    '@import \'tailwindcss/utilities.css\';',
  ].join('\n')
  const tailwind = await compile(entry, {
    base: UI_ROOT,
    loadStylesheet: async (id: string, base: string) => {
      const path = id.startsWith('tailwindcss/') ? join(tailwindDir, id.slice('tailwindcss/'.length)) : resolve(base, id)

      return { path, base: dirname(path), content: readFileSync(path, 'utf8') }
    },
  })
  const verdicts = new Map<string, boolean>()
  let size = tailwind.build([]).length

  return {
    builds(token: string) {
      if (!verdicts.has(token)) {
        const next = tailwind.build([token]).length

        verdicts.set(token, next > size)
        size = next
      }

      return verdicts.get(token)!
    },
  }
}

/** The UI layer's source files (components, composables, styles), relative to `UI_ROOT` */
export async function listSourceFiles(pattern = 'app/**/*.{vue,ts,scss,css}') {
  const files: string[] = []

  for await (const file of glob(pattern, { cwd: UI_ROOT })) {
    if (!/\.(?:vue|ts|scss|css)$/.test(file)) {
      continue
    }

    files.push(file)
  }

  return files.sort()
}

export function readSource(file: string) {
  return readFileSync(join(UI_ROOT, file), 'utf8')
}

const STRING_LITERAL = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g

/**
 * The parts of a file classes can be written in: a template and styles whole, and only the string literals of
 * script, so identifiers (`disabled`, `px`, `tab`) are not read as classes
 */
export function classSource(file: string, code = readSource(file)) {
  if (/\.s?css$/.test(file)) {
    return code
  }

  const script = file.endsWith('.vue') ? code.match(/<script[\s\S]*?<\/script>/g)?.join('\n') ?? '' : code
  const markup = file.endsWith('.vue') ? code.replace(/<script[\s\S]*?<\/script>/g, '') : ''

  return `${markup}\n${script.match(STRING_LITERAL)?.join('\n') ?? ''}`
}

/** The class-like tokens of a source (`classSource`): runs of characters that can be in a class */
export function extractTokens(code: string) {
  return new Set(code.match(/[^\s'"`{}<>;,=]+/g) ?? [])
}

/** Prints findings grouped by file and exits non-zero in `--strict` mode when there are any */
export function report(options: { title: string, findings: Map<string, string[]>, hint: string }) {
  const { title, findings, hint } = options
  const strict = process.argv.includes('--strict')
  const total = [...findings.values()].reduce((sum, list) => sum + list.length, 0)

  for (const [file, list] of findings) {
    console.log(`${relative(process.cwd(), join(UI_ROOT, file))}\n  ${list.join('\n  ')}`)
  }

  console.log(`\n${title}: ${total} in ${findings.size} files. ${hint}`)

  if (strict && total) {
    process.exitCode = 1
  }
}
