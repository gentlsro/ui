/**
 * Moves the trigger of Dialog, Menu, MenuProxy, MenuConfirmation and Tooltip from the DOM parent into the `#trigger` slot:
 *
 *   <Btn label="Edit">            →   <Menu>
 *     <Menu>…</Menu>                    <template #trigger="{ props }">
 *   </Btn>                                <Btn label="Edit" v-bind="props" />
 *                                       </template>
 *                                       …
 *                                     </Menu>
 *
 * A Tooltip and a Menu on one parent become one trigger (the menu wraps the tooltip, the element binds both). Popups
 * with `target` or `referenceTarget` are left alone. Cases it can't do safely are listed for hand review, with the
 * reason, and left as they are. Dry run by default: prints a diff per file and the report; `--write` saves.
 *
 *   bun packages/UI/scripts/codemods/popup-trigger.ts [--write] [--report <file>] <dir or file>...
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { glob } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import process from 'node:process'

import { rewriteSfc } from './popup-trigger.lib'

const args = process.argv.slice(2)
const write = args.includes('--write')
const reportIndex = args.indexOf('--report')
const reportFile = reportIndex === -1 ? undefined : args[reportIndex + 1]
const targets = args.filter((arg, index) => !arg.startsWith('--') && (reportIndex === -1 || index !== reportIndex + 1))

if (!targets.length) {
  console.error('Usage: popup-trigger.ts [--write] [--report <file>] <dir or file>...')
  process.exit(1)
}

async function listVueFiles(target: string) {
  if (statSync(target).isFile()) {
    return [target]
  }

  const files: string[] = []

  for await (const file of glob('**/*.vue', { cwd: target, exclude: name => name === 'node_modules' || name.startsWith('.') })) {
    const path = join(target, file)

    if (statSync(path).isFile()) {
      files.push(path)
    }
  }

  return files
}

function diff(file: string, before: string, after: string) {
  const dir = mkdtempSync(join(tmpdir(), 'popup-trigger-'))
  const a = join(dir, 'a.vue')
  const b = join(dir, 'b.vue')
  writeFileSync(a, before)
  writeFileSync(b, after)

  const output = spawnSync('git', ['diff', '--no-index', '--no-color', a, b], { encoding: 'utf8' }).stdout

  return output.replaceAll(a, `a/${file}`).replaceAll(b, `b/${file}`)
}

const report: string[] = []
let movedCount = 0
let unsafeCount = 0
let changedFiles = 0

for (const file of (await Promise.all(targets.map(listVueFiles))).flat().sort()) {
  const source = readFileSync(file, 'utf8')

  if (!/<(?:Dialog|Menu|MenuProxy|MenuConfirmation|Tooltip|menu-proxy|menu-confirmation)\b/.test(source)) {
    continue
  }

  const name = relative(process.cwd(), file)
  const { code, moved, unsafe } = rewriteSfc(source)

  if (!moved.length && !unsafe.length) {
    continue
  }

  report.push(name)
  moved.forEach(item => report.push(`  moved   ${item.line}: ${item.popup}: ${item.reason}`))
  unsafe.forEach(item => report.push(`  UNSAFE  ${item.line}: <${item.popup}> ${item.reason}`))
  movedCount += moved.length
  unsafeCount += unsafe.length

  if (code !== source) {
    changedFiles++

    if (write) {
      writeFileSync(file, code)
    } else {
      console.log(diff(name, source, code))
    }
  }
}

const summary = `\n${movedCount} popup edits in ${changedFiles} files, ${unsafeCount} popups left for hand review.${write ? '' : ' Dry run: pass --write to save.'}`
const text = `${report.join('\n')}\n${summary}\n`

console.log(text)

if (reportFile) {
  writeFileSync(reportFile, text)
}
