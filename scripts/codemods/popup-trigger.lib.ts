/**
 * Finds and rewrites popups that take their DOM parent as trigger (`<Btn><Menu /></Btn>`) into the `#trigger` slot
 * (`<Menu><template #trigger="{ props }"><Btn v-bind="props" /></template></Menu>`). Shared by the codemod and the
 * guard. Edits splice the original text, so formatting outside the moved elements stays as it was.
 */
import type { AttributeNode, DirectiveNode, ElementNode, RootNode, TemplateChildNode } from '@vue/compiler-core'
import { parse } from '@vue/compiler-sfc'

/** The popups that open from a trigger, and the attribute their trigger carries (`data-menu-trigger`) */
const POPUPS: Record<string, 'dialog' | 'menu' | 'tooltip'> = {
  Dialog: 'dialog',
  Menu: 'menu',
  MenuProxy: 'menu',
  MenuConfirmation: 'menu',
  Tooltip: 'tooltip',
}

const NODE_ELEMENT = 1
const PROP_ATTRIBUTE = 6
const PROP_DIRECTIVE = 7

/** Props that name the popup's trigger or reference themselves: the popup does not use its parent */
const ANCHOR_PROPS = ['target', 'referenceTarget']

/** Directives the parent hands to the popup that replaces it in the tree */
const MOVED_DIRECTIVES = ['if', 'else-if', 'else']

type Parent = ElementNode | RootNode

export type PopupFinding = {
  line: number
  popup: string
  reason: string
}

export type PopupGroup = {
  parent: ElementNode
  popups: ElementNode[]
}

export type PopupAnalysis = {
  groups: PopupGroup[]
  unsafe: PopupFinding[]
}

function pascal(tag: string) {
  return tag.replace(/(?:^|-)(\w)/g, (_, char: string) => char.toUpperCase())
}

function camel(name: string) {
  return name.replace(/-(\w)/g, (_, char: string) => char.toUpperCase())
}

export function popupKind(element: ElementNode) {
  // (lowercase `<menu>` is the HTML element)
  const isComponentTag = element.tag !== element.tag.toLowerCase() || element.tag.includes('-')

  return isComponentTag ? POPUPS[pascal(element.tag)] : undefined
}

function directives(element: ElementNode) {
  return element.props.filter((prop): prop is DirectiveNode => prop.type === PROP_DIRECTIVE)
}

function findDirective(element: ElementNode, name: string) {
  return directives(element).find(prop => prop.name === name)
}

function argName(directive: DirectiveNode) {
  return directive.arg && 'content' in directive.arg ? directive.arg.content : undefined
}

function hasProp(element: ElementNode, names: string[]) {
  return element.props.some(prop => {
    const name = prop.type === PROP_ATTRIBUTE ? prop.name : prop.name === 'bind' ? argName(prop) : undefined

    return !!name && names.includes(camel(name))
  })
}

function hasObjectBind(element: ElementNode) {
  return directives(element).some(prop => prop.name === 'bind' && !prop.arg)
}

export function hasTriggerSlot(element: ElementNode) {
  return element.children.some(child => {
    if (child.type !== NODE_ELEMENT || child.tag !== 'template') {
      return false
    }

    const slot = findDirective(child, 'slot')

    return !!slot && argName(slot) === 'trigger'
  })
}

export function dialogManual(element: ElementNode) {
  return popupKind(element) === 'dialog' && element.props.find(prop =>
    prop.type === PROP_ATTRIBUTE ? prop.name === 'manual' : prop.name === 'bind' && argName(prop) === 'manual',
  )
}

function hasModel(element: ElementNode) {
  return hasProp(element, ['modelValue']) || directives(element).some(prop =>
    prop.name === 'model' && (!prop.arg || argName(prop) === 'modelValue'),
  )
}

function hasDynamicBinding(element: ElementNode) {
  return directives(element).some(prop => {
    if (!prop.arg) {
      return prop.name === 'bind'
    }

    return !('isStatic' in prop.arg && prop.arg.isStatic)
  })
}

/** A popup that neither has a `#trigger` slot nor names its anchor: it takes its DOM parent as trigger */
export function usesParentAsTrigger(element: ElementNode) {
  if (popupKind(element) === 'dialog') {
    return !hasModel(element) && !hasTriggerSlot(element) && !hasProp(element, ['target', 'ref'])
  }

  // (a manual virtual menu opens at the pointer, from code)
  const isVirtual = hasProp(element, ['manual']) && hasProp(element, ['virtualConfig'])

  return !!popupKind(element) && !hasTriggerSlot(element) && !hasProp(element, ANCHOR_PROPS) && !isVirtual
}

export function parseTemplate(source: string) {
  const { descriptor } = parse(source)

  return descriptor.template?.ast
}

function walk(node: Parent, visit: (element: ElementNode, parent: Parent) => void) {
  for (const child of node.children as TemplateChildNode[]) {
    if (child.type === NODE_ELEMENT) {
      visit(child, node)
      walk(child, visit)
    }
  }
}

function isElement(node: Parent): node is ElementNode {
  return node.type === NODE_ELEMENT
}

/**
 * The parents the codemod can move into a `#trigger` slot, and every popup it can't move safely, with the reason
 */
export function analyze(root: RootNode): PopupAnalysis {
  const unsafe: PopupFinding[] = []
  const byParent = new Map<ElementNode, ElementNode[]>()

  walk(root, (element, parent) => {
    const flag = (reason: string) => unsafe.push({ line: element.loc.start.line, popup: element.tag, reason })

    if (popupKind(element) === 'dialog') {
      if (dialogManual(element) || hasDynamicBinding(element)) {
        return flag('review manual or dynamic bindings and choose v-model, #trigger or target')
      }

      if (hasTriggerSlot(element) || hasProp(element, ['target'])) {
        return
      }

      const button = isElement(parent) && ['Btn', 'button'].includes(parent.tag)

      if (hasModel(element)) {
        if (button) {
          flag('controlled Dialog inside a button: check whether the button should open it')
        }

        return
      }

      const dynamicSlot = element.children.some(child => child.type === NODE_ELEMENT
        && child.tag === 'template' && hasDynamicBinding(child))

      if (!button || dynamicSlot || hasProp(element, ['ref']) || findDirective(element, 'slot')
        || hasProp(parent, ['href', 'to', 'formaction', 'ariaControls', 'ariaExpanded', 'ariaHaspopup'])
        || directives(parent).some(prop => ['on', 'show'].includes(prop.name))
        || hasDynamicBinding(parent)
        || parent.children.some(child => child !== element && child.type === NODE_ELEMENT
          && !['span', 'strong', 'i', 'IconRenderer'].includes(child.tag))) {
        return flag('ambiguous Dialog opener: choose #trigger, target or explicit control by hand')
      }
    }

    if (!usesParentAsTrigger(element)) {
      return
    }

    if (hasObjectBind(element)) {
      return flag('binds an object (`v-bind="…"`), so it may set `target` itself: check it by hand')
    }

    if (!isElement(parent) || parent.tag === 'template' || parent.tag === 'slot') {
      return flag('its DOM parent is outside this element (template root, `<template>` or `<slot>`): give it a trigger by hand')
    }

    if (popupKind(parent)) {
      return flag(`sits in the content of a ${parent.tag}, whose panel is its DOM parent: give it a trigger by hand`)
    }

    const ownCondition = ['if', 'else-if', 'else', 'show', 'for'].find(name => findDirective(element, name))

    if (ownCondition) {
      return flag(`has \`v-${ownCondition}\`: its trigger would follow it. Move the condition by hand`)
    }

    byParent.set(parent, [...byParent.get(parent) ?? [], element])
  })

  const groups: PopupGroup[] = []

  for (const [parent, popups] of byParent) {
    const flag = (reason: string) => popups.forEach(popup => unsafe.push({ line: popup.loc.start.line, popup: popup.tag, reason }))
    const kinds = popups.map(popupKind)

    if (findDirective(parent, 'for')) {
      flag(`its parent <${parent.tag}> has \`v-for\`: move it into the slot by hand`)
    } else if (findDirective(parent, 'slot')) {
      flag(`its parent <${parent.tag}> has \`v-slot\`: move it into the slot by hand`)
    } else if (hasObjectBind(parent)) {
      flag(`its parent <${parent.tag}> already binds an object (\`v-bind="…"\`): merge the trigger props by hand`)
    } else if (popups.length > 2 || new Set(kinds).size !== kinds.length) {
      flag(`its parent <${parent.tag}> is the trigger of two popups of one kind: split them by hand`)
    } else {
      // The menu wraps the tooltip, so the tooltip's trigger is the element itself
      groups.push({ parent, popups: popups.toSorted((a, b) => (popupKind(a) === 'menu' ? -1 : 0) - (popupKind(b) === 'menu' ? -1 : 0)) })
    }
  }

  return { groups, unsafe }
}

// --- Text edits ---

type Edit = { start: number, end: number, text: string }

function applyEdits(text: string, edits: Edit[]) {
  return edits
    // (from the end; at one offset the replacement first, so an insertion there lands before it)
    .toSorted((a, b) => (b.start - a.start) || (b.end - a.end))
    .reduce((result, edit) => result.slice(0, edit.start) + edit.text + result.slice(edit.end), text)
}

function lineIndent(source: string, offset: number) {
  const lineStart = source.lastIndexOf('\n', offset - 1) + 1

  return source.slice(lineStart).match(/^[ \t]*/)![0].length
}

/** Moves every line after the first by `delta` columns */
function reindent(text: string, delta: number) {
  if (!delta) {
    return text
  }

  return text.replace(/\n([ \t]*)(?=\S)/g, (_, indent: string) => `\n${' '.repeat(Math.max(0, indent.length + delta))}`)
}

/** Where the start tag ends: the offset of its `>` (or of `/` in `/>`) */
function startTagEnd(source: string, element: ElementNode) {
  const lastProp = element.props.at(-1)
  const from = lastProp ? lastProp.loc.end.offset : element.loc.start.offset + 1 + element.tag.length
  const close = source.indexOf('>', from)

  return source[close - 1] === '/' ? close - 1 : close
}

/** Removes `[start, end)` and the blank space before it (up to the line break when the range starts its line) */
function removalEdit(source: string, start: number, end: number): Edit {
  const lineStart = source.lastIndexOf('\n', start - 1)
  const isLineStart = /^[ \t]*$/.test(source.slice(lineStart + 1, start))
  const spaceStart = start - source.slice(0, start).match(/[ \t]*$/)![0].length

  return { start: isLineStart ? lineStart : spaceStart, end, text: '' }
}

/** Adds `attribute` after the last one in a start tag: on its own line when the tag already spans lines */
function attributeEdit(source: string, element: ElementNode, attribute: string): Edit {
  const end = startTagEnd(source, element)
  const lastProp = element.props.at(-1)
  const at = lastProp ? lastProp.loc.end.offset : element.loc.start.offset + 1 + element.tag.length
  const isMultiline = source.slice(element.loc.start.offset, end).includes('\n')
  const text = isMultiline && lastProp
    ? `\n${' '.repeat(lineIndent(source, lastProp.loc.start.offset))}${attribute}`
    : ` ${attribute}`

  return { start: at, end: at, text }
}

/** Adds `attributes` right after the tag name, each on its own line when the tag spans lines */
function leadingAttributeEdit(source: string, element: ElementNode, attributes: string[]): Edit {
  const at = element.loc.start.offset + 1 + element.tag.length
  const end = startTagEnd(source, element)
  const firstProp = element.props[0]
  const isMultiline = source.slice(element.loc.start.offset, end).includes('\n')
  const separator = isMultiline && firstProp ? `\n${' '.repeat(lineIndent(source, firstProp.loc.start.offset))}` : ' '

  return { start: at, end: at, text: attributes.map(attribute => `${separator}${attribute}`).join('') }
}

/** Closes an element whose content is only blank space and comments: `<Btn …></Btn>` → `<Btn … />` */
function selfCloseEdit(source: string, element: ElementNode, removed: ElementNode[]): Edit | undefined {
  const rest = element.children.filter(child => !removed.includes(child as ElementNode))
  const isEmpty = rest.every(child => child.type === 2 && !child.content.trim())

  if (!isEmpty || source[startTagEnd(source, element)] === '/') {
    return
  }

  const tagEnd = startTagEnd(source, element)
  const isMultiline = source.slice(element.loc.start.offset, tagEnd).includes('\n')

  return {
    start: tagEnd - source.slice(0, tagEnd).match(/\s*$/)![0].length,
    end: element.loc.end.offset,
    text: isMultiline ? `\n${' '.repeat(lineIndent(source, element.loc.start.offset))}/>` : ' />',
  }
}

function slotVariable(name: string, usedText: string) {
  let variable = name

  for (let index = 2; new RegExp(`\\b${variable}\\b`).test(usedText); index++) {
    variable = `${name}${index}`
  }

  return variable
}

function propText(source: string, prop: AttributeNode | DirectiveNode) {
  return source.slice(prop.loc.start.offset, prop.loc.end.offset)
}

/**
 * The text that replaces `group.parent`: the popups, outermost first, each with a `#trigger` slot, and the parent in
 * the innermost slot with the trigger props bound
 */
export function rewriteGroup(source: string, group: PopupGroup) {
  const { parent, popups } = group
  const baseIndent = lineIndent(source, parent.loc.start.offset)
  const movedDirectives = MOVED_DIRECTIVES
    .map(name => findDirective(parent, name))
    .filter((prop): prop is DirectiveNode => !!prop)

  // The parent without its popups and moved directives (edits in source offsets, then cut out)
  const selfClose = selfCloseEdit(source, parent, popups)
  const parentEdits: Edit[] = [
    ...selfClose ? [selfClose] : popups.map(popup => removalEdit(source, popup.loc.start.offset, popup.loc.end.offset)),
    ...movedDirectives.map(prop => removalEdit(source, prop.loc.start.offset, prop.loc.end.offset)),
  ]

  // A comment right before a popup labels it: it moves above the rewritten element
  const labels = popups.flatMap(popup => {
    const index = parent.children.indexOf(popup)
    const previous = parent.children.slice(0, index).toReversed().find(child => child.type !== 2 || child.content.trim())

    return previous?.type === 3 ? [previous] : []
  })

  if (!selfClose) {
    parentEdits.push(...labels.map(label => removalEdit(source, label.loc.start.offset, label.loc.end.offset)))
  }

  const parentText = source.slice(parent.loc.start.offset, parent.loc.end.offset)
  // (a `props` slot variable would shadow the script's `props` in the slot)
  const hasScriptProps = /\b(?:const|let|var)\s+props\b/.test(source)
  const variables = popups.length === 1
    ? [slotVariable(hasScriptProps ? 'triggerProps' : 'props', parentText)]
    : popups.map(popup => slotVariable(`${popupKind(popup)}Props`, parentText))

  const bindValue = variables.length === 1 ? variables[0] : `{ ${variables.map(name => `...${name}`).join(', ')} }`
  parentEdits.push(attributeEdit(source, parent, `v-bind="${bindValue}"`))

  const offset = parent.loc.start.offset
  const element = applyEdits(parentText, parentEdits.map(edit => ({ ...edit, start: edit.start - offset, end: edit.end - offset })))
    // (what the removals leave: at most one blank line, none before the closing tag)
    .replace(/\n[ \t]*\n(?:[ \t]*\n)+/g, '\n\n')
    .replace(/\n[ \t]*\n([ \t]*<\/[\w.-]+>)$/, '\n$1')

  // Innermost first: each popup wraps what is built so far in its `#trigger` slot
  let inner = element
  let innerIndent = baseIndent

  for (let index = popups.length - 1; index >= 0; index--) {
    const popup = popups[index]!
    const popupIndent = baseIndent + index * 4
    const isOutermost = index === 0

    const popupEdits: Edit[] = []
    const tagEnd = startTagEnd(source, popup)
    const isSelfClosing = source[tagEnd] === '/'
    const slotIndent = ' '.repeat(popupIndent + 2)
    const slotText = `\n${slotIndent}<template #trigger="{ props${variables[index] === 'props' ? '' : `: ${variables[index]}`} }">`
      + `\n${' '.repeat(popupIndent + 4)}${reindent(inner, popupIndent + 4 - innerIndent)}`
      + `\n${slotIndent}</template>${
      // (a blank line between the trigger and the popup's content)
        popup.children.some(child => child.type !== 2 || child.content.trim()) ? '\n' : ''}`

    // (`v-if` first, as the attribute order wants)
    if (isOutermost && movedDirectives.length) {
      popupEdits.push(leadingAttributeEdit(source, popup, movedDirectives.map(prop => propText(source, prop))))
    }

    const inserted = isSelfClosing ? `>${slotText}\n${' '.repeat(popupIndent)}</${popup.tag}>` : slotText
    const spaceBefore = source.slice(0, tagEnd).match(/\s*$/)![0].length

    popupEdits.push(isSelfClosing
      ? { start: tagEnd - spaceBefore, end: tagEnd + 2, text: inserted }
      : { start: tagEnd + 1, end: tagEnd + 1, text: inserted })

    const popupStart = popup.loc.start.offset
    const popupText = applyEdits(
      source.slice(popupStart, popup.loc.end.offset),
      popupEdits.map(edit => ({ ...edit, start: edit.start - popupStart, end: edit.end - popupStart })),
    )

    // (the slot text is already at its final indent; only the popup's own lines move)
    inner = reindentOutside(popupText, popupIndent - lineIndent(source, popupStart), inserted)
    innerIndent = popupIndent
  }

  const labelText = labels.map(label => `${source.slice(label.loc.start.offset, label.loc.end.offset)}\n${' '.repeat(baseIndent)}`)

  return labelText.join('') + inner
}

/** `reindent`, except inside `keep` (already at its final indent) */
function reindentOutside(text: string, delta: number, keep: string) {
  const at = text.indexOf(keep)

  if (at === -1) {
    return reindent(text, delta)
  }

  return reindent(text.slice(0, at), delta) + keep + reindent(text.slice(at + keep.length), delta)
}

export type RewriteResult = {
  code: string
  moved: PopupFinding[]
  unsafe: PopupFinding[]
}

/**
 * Rewrites every safe group in an SFC. Nested groups (a trigger inside another trigger's content) take one pass each
 */
export function rewriteSfc(source: string): RewriteResult {
  let code = source
  const moved: PopupFinding[] = []
  let unsafe: PopupFinding[] = []

  for (let pass = 0; pass < 10; pass++) {
    const root = parseTemplate(code)

    if (!root) {
      break
    }

    // Separate pass so attribute removals never overlap a moved ancestor.
    const removals: Edit[] = []
    walk(root, element => {
      const manual = dialogManual(element)

      if (!manual || !hasModel(element) || hasDynamicBinding(element)
        || hasProp(element, ['target']) || hasTriggerSlot(element)) {
        return
      }

      const enabled = manual.type === PROP_ATTRIBUTE
        ? !manual.value || ['', 'manual'].includes(manual.value.content)
        : manual.exp?.loc.source.trim() === 'true'

      if (enabled) {
        removals.push(removalEdit(code, manual.loc.start.offset, manual.loc.end.offset))
        moved.push({ line: manual.loc.start.line, popup: element.tag, reason: 'removed redundant manual' })
      }
    })

    if (removals.length) {
      code = applyEdits(code, removals)
      continue
    }

    const analysis = analyze(root)
    unsafe = analysis.unsafe

    // Groups whose ranges don't overlap: the rest wait for the next pass
    const chosen: PopupGroup[] = []

    for (const group of analysis.groups) {
      const { start, end } = { start: group.parent.loc.start.offset, end: group.parent.loc.end.offset }
      const overlaps = chosen.some(other => start < other.parent.loc.end.offset && other.parent.loc.start.offset < end)

      if (!overlaps) {
        chosen.push(group)
      }
    }

    if (!chosen.length) {
      break
    }

    for (const group of chosen) {
      moved.push({
        line: group.parent.loc.start.line,
        popup: group.popups.map(popup => popup.tag).join(' + '),
        reason: `<${group.parent.tag}> moved into the #trigger slot`,
      })
    }

    code = applyEdits(code, chosen.map(group => ({
      start: group.parent.loc.start.offset,
      end: group.parent.loc.end.offset,
      text: rewriteGroup(code, group),
    })))
  }

  return { code, moved, unsafe }
}
