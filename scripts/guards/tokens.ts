import { readFileSync } from 'node:fs'
import process from 'node:process'
import { glob } from 'node:fs/promises'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createGenerator, expandVariantGroup } from '@unocss/core'
import type { UnoGenerator } from '@unocss/core'

/** The UI layer's root (`packages/UI`) */
export const UI_ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')

/** The UnoCSS generator of the UI layer's own config */
export async function createUIGenerator() {
  const { default: config } = await import(join(UI_ROOT, 'uno.config.ts'))

  return createGenerator(config)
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

/** The tokens UnoCSS reads in a file, with variant groups expanded as `transformerVariantGroup` does */
export async function extractTokens(uno: UnoGenerator, file: string, code = readSource(file)) {
  const tokens = new Set<string>()

  await uno.applyExtractors(expandVariantGroup(code, [':']), join(UI_ROOT, file), tokens)

  return tokens
}

/** Whether UnoCSS generates CSS for the token (so it is a class, not a word that happens to be in the file) */
export async function generatesCss(uno: UnoGenerator, token: string) {
  const parsed = await uno.parseToken(token)

  return !!parsed?.length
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
