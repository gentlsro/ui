/**
 * Rewrites 2.x form validation composables and result types to 3.0's unified `useValidation` and `ValidationMeta`:
 *
 *   useArk({ schema, state })           →  useValidation({ schema, state })
 *   useZod({ schema, state })           →  useValidation({ schema, state })
 *   useValidationResult({ scope })      →  useValidation({ scope })
 *   IArkResult / IZodNewResult          →  ValidationMeta
 *
 * Also updates explicit imports from `composables/useArk`, `composables/useZod` and `composables/useValidationResult`
 * and merges duplicate imports. Leaves `useZodOld`, object property keys, member accesses and local declarations alone.
 * Dry run by default: prints a diff per file and the summary; `--write` saves.
 *
 *   bun packages/UI/scripts/codemods/use-validation.ts [--write] [--report <file>] <dir or file>...
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { glob } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { extname, join, relative } from 'node:path'
import process from 'node:process'

import { rewriteValidationSource } from './use-validation.lib.ts'

const args = process.argv.slice(2)
const write = args.includes('--write')
const reportIndex = args.indexOf('--report')
const reportFile = reportIndex === -1 ? undefined : args[reportIndex + 1]
const targets = args.filter((arg, index) => !arg.startsWith('--') && (reportIndex === -1 || index !== reportIndex + 1))

if (!targets.length) {
  console.error('Usage: use-validation.ts [--write] [--report <file>] <dir or file>...')
  process.exit(1)
}

async function listSourceFiles(target: string) {
  if (statSync(target).isFile()) {
    return [target]
  }

  const files: string[] = []

  for await (const file of glob('**/*.{vue,ts,mts,tsx,js,mjs}', {
    cwd: target,
    exclude: name => name === 'node_modules' || name.startsWith('.'),
  })) {
    const path = join(target, file)

    if (statSync(path).isFile()) {
      files.push(path)
    }
  }

  return files
}

function diff(file: string, before: string, after: string) {
  const dir = mkdtempSync(join(tmpdir(), 'use-validation-'))
  const ext = extname(file) || '.ts'
  const a = join(dir, `a${ext}`)
  const b = join(dir, `b${ext}`)
  writeFileSync(a, before)
  writeFileSync(b, after)

  const output = spawnSync('git', ['diff', '--no-index', '--no-color', a, b], { encoding: 'utf8' }).stdout

  return output.replaceAll(a, `a/${file}`).replaceAll(b, `b/${file}`)
}

const report: string[] = []
let editCount = 0
let changedFiles = 0

for (const file of (await Promise.all(targets.map(listSourceFiles))).flat().sort()) {
  const source = readFileSync(file, 'utf8')
  const { code, edits } = rewriteValidationSource(source, file)

  if (!edits.length) {
    continue
  }

  const name = relative(process.cwd(), file)
  report.push(name)
  edits.forEach(item => report.push(`  ${item.line}: ${item.from} -> ${item.to}`))
  editCount += edits.length

  if (code !== source) {
    changedFiles++

    if (write) {
      writeFileSync(file, code)
    } else {
      console.log(diff(name, source, code))
    }
  }
}

const summary = `\n${editCount} validation edits in ${changedFiles} files.${write ? '' : ' Dry run: pass --write to save.'}`
const text = `${report.join('\n')}\n${summary}\n`

console.log(text)

if (reportFile) {
  writeFileSync(reportFile, text)
}
