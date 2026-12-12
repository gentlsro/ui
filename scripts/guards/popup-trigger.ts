/**
 * Fails when a Dialog, Menu, MenuProxy, MenuConfirmation or Tooltip sits directly inside its would-be trigger
 * (`<Btn><Menu /></Btn>`). Popups get their trigger through `#trigger`, never from the parent; a popup opened from code
 * names its anchor with `target` / `referenceTarget` instead. A popup that binds an object (`v-bind="menuProps"`) is
 * trusted to set them. `popup-trigger.ts` in `scripts/codemods` moves most cases.
 *
 *   bun packages/UI/scripts/guards/popup-trigger.ts [dir or file]...   (default: the UI layer's `app`)
 */
import type { ElementNode, RootNode, TemplateChildNode } from '@vue/compiler-core'
import { readFileSync, statSync } from 'node:fs'
import { glob } from 'node:fs/promises'
import { join, relative } from 'node:path'
import process from 'node:process'

import { dialogManual, parseTemplate, usesParentAsTrigger } from '../codemods/popup-trigger.lib'
import { UI_ROOT } from './tokens'

const targets = process.argv.slice(2).filter(arg => !arg.startsWith('--'))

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

function findings(root: RootNode) {
  const lines: string[] = []

  const visit = (node: RootNode | ElementNode) => {
    for (const child of node.children as TemplateChildNode[]) {
      if (child.type !== 1) {
        continue
      }

      const isTrusted = child.props.some(prop => prop.type === 7 && prop.name === 'bind' && !prop.arg)

      if (dialogManual(child)) {
        lines.push(`${child.loc.start.line}: Dialog manual was removed; use v-model, #trigger or target`)
      } else if (child.tag === 'Dialog' && usesParentAsTrigger(child) && !isTrusted) {
        lines.push(`${child.loc.start.line}: Dialog needs #trigger, target, v-model or a ref for exposed methods`)
      } else if (usesParentAsTrigger(child) && !isTrusted) {
        lines.push(`${child.loc.start.line}: <${child.tag}> takes its parent as trigger; give it a #trigger slot (or target / referenceTarget)`)
      }

      visit(child)
    }
  }

  visit(root)

  return lines
}

let total = 0
const files = (await Promise.all((targets.length ? targets : [join(UI_ROOT, 'app')]).map(listVueFiles))).flat().sort()

for (const file of files) {
  const source = readFileSync(file, 'utf8')

  if (!/<(?:Dialog|Menu|MenuProxy|MenuConfirmation|Tooltip|menu-proxy|menu-confirmation)\b/.test(source)) {
    continue
  }

  const root = parseTemplate(source)
  const list = root ? findings(root) : []

  if (list.length) {
    total += list.length
    console.log(`${relative(process.cwd(), file)}\n  ${list.join('\n  ')}`)
  }
}

console.log(`\nPopups inside their would-be trigger: ${total}. Run scripts/codemods/popup-trigger.ts, or see packages/UI/AGENTS.md.`)

if (total) {
  process.exitCode = 1
}
