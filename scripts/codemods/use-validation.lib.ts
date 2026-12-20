import { babelParse, MagicString, parse } from 'vue/compiler-sfc'

const VALUE_RENAMES: Record<string, string> = {
  useArk: 'useValidation',
  useZod: 'useValidation',
  useValidationResult: 'useValidation',
}

const TYPE_RENAMES: Record<string, string> = {
  IArkResult: 'ValidationMeta',
  IZodNewResult: 'ValidationMeta',
}

const QUICK_PATTERN = /\b(?:useArk|useZod|useValidationResult|IArkResult|IZodNewResult)\b/
const COMPOSABLE_PATH_RE = /\/composables\/(?:useArk|useZod|useValidationResult)(\.(?:ts|mts|js|mjs))?$/

type AstNode = {
  type: string
  start?: number | null
  end?: number | null
  loc?: { start: { line: number } }
  [key: string]: any
}

export type ValidationEdit = {
  line: number
  from: string
  to: string
}

type ImportEntry = {
  node: AstNode
  source: string
  isTypeOnly: boolean
  specifiers: Array<{
    imported: string
    local: string
    isType: boolean
  }>
}

function lineAt(source: string, offset: number) {
  let line = 1
  for (let i = 0; i < offset; i++) {
    if (source.charCodeAt(i) === 10) {
      line++
    }
  }

  return line
}

function collectLocalDeclarations(ast: AstNode) {
  const locals = new Set<string>()

  function visit(node: AstNode | null | undefined) {
    if (!node || typeof node !== 'object') {
      return
    }
    if (node.type === 'FunctionDeclaration' && node.id?.name) {
      locals.add(node.id.name)
    } else if (node.type === 'VariableDeclarator' && node.id?.type === 'Identifier') {
      locals.add(node.id.name)
    } else if ((node.type === 'TSTypeAliasDeclaration' || node.type === 'TSInterfaceDeclaration') && node.id?.name) {
      locals.add(node.id.name)
    }

    for (const key of Object.keys(node)) {
      if (key === 'loc' || key === 'start' || key === 'end' || key === 'extra') {
        continue
      }
      const child = node[key]
      if (Array.isArray(child)) {
        for (const item of child) {
          if (item && typeof item === 'object' && 'type' in item) {
            visit(item)
          }
        }
      } else if (child && typeof child === 'object' && 'type' in child) {
        visit(child)
      }
    }
  }

  visit(ast)

  return locals
}

function rewriteScriptBlock(
  ms: MagicString,
  fullSource: string,
  content: string,
  offset: number,
  edits: ValidationEdit[],
) {
  if (!QUICK_PATTERN.test(content)) {
    return
  }

  const ast = babelParse(content, {
    sourceType: 'module',
    plugins: ['typescript', 'jsx'],
  }) as unknown as AstNode

  const localDecls = collectLocalDeclarations(ast)
  const aliasedImports = new Set<string>()
  const importsByTarget = new Map<string, ImportEntry[]>()

  for (const stmt of ast.program.body as AstNode[]) {
    if (stmt.type !== 'ImportDeclaration') {
      continue
    }

    const rawSource = String(stmt.source?.value ?? '')
    const matchesPath = COMPOSABLE_PATH_RE.test(rawSource)
    const renamedSpecifiers: ImportEntry['specifiers'] = []
    let touchesValidation = matchesPath

    for (const spec of (stmt.specifiers ?? []) as AstNode[]) {
      if (spec.type !== 'ImportSpecifier') {
        continue
      }
      const imported = spec.imported?.name ?? spec.imported?.value
      const local = spec.local?.name
      if (typeof imported !== 'string' || typeof local !== 'string') {
        continue
      }
      const isTypeSpec = stmt.importKind === 'type' || spec.importKind === 'type'
      const mapped = isTypeSpec
        ? (TYPE_RENAMES[imported] ?? VALUE_RENAMES[imported])
        : (VALUE_RENAMES[imported] ?? TYPE_RENAMES[imported])

      if (mapped) {
        touchesValidation = true
        if (local !== imported) {
          aliasedImports.add(local)
        }
        renamedSpecifiers.push({
          imported: mapped,
          local: local === imported ? mapped : local,
          isType: isTypeSpec,
        })
      } else {
        renamedSpecifiers.push({ imported, local, isType: isTypeSpec })
      }
    }

    if (!touchesValidation) {
      continue
    }

    const newSource = matchesPath
      ? rawSource.replace(COMPOSABLE_PATH_RE, '/composables/useValidation$1')
      : rawSource
    const key = `${stmt.importKind === 'type' ? 'type:' : 'val:'}${newSource}`
    const list = importsByTarget.get(key) ?? []
    list.push({
      node: stmt,
      source: newSource,
      isTypeOnly: stmt.importKind === 'type',
      specifiers: renamedSpecifiers,
    })
    importsByTarget.set(key, list)
  }

  // Rewrite and deduplicate touched import declarations
  for (const group of importsByTarget.values()) {
    const first = group[0]!
    const seen = new Set<string>()
    const merged: ImportEntry['specifiers'] = []
    for (const entry of group) {
      for (const spec of entry.specifiers) {
        const sig = `${spec.isType ? 'type ' : ''}${spec.imported}:${spec.local}`
        if (!seen.has(sig)) {
          seen.add(sig)
          merged.push(spec)
        }
      }
    }

    const quote = content[first.node.source.start] === '"' ? '"' : '\''
    const allType = first.isTypeOnly || merged.every(spec => spec.isType)
    const parts = merged.map(spec => {
      const prefix = !allType && spec.isType ? 'type ' : ''

      return spec.imported === spec.local
        ? `${prefix}${spec.imported}`
        : `${prefix}${spec.imported} as ${spec.local}`
    })
    const replacement = `import ${allType ? 'type ' : ''}{ ${parts.join(', ')} } from ${quote}${first.source}${quote}`

    ms.overwrite(offset + first.node.start, offset + first.node.end, replacement)
    edits.push({
      line: lineAt(fullSource, offset + first.node.start),
      from: content.slice(first.node.start, first.node.end),
      to: replacement,
    })

    for (const extra of group.slice(1)) {
      let removeEnd = extra.node.end
      if (content[removeEnd] === '\r' && content[removeEnd + 1] === '\n') {
        removeEnd += 2
      } else if (content[removeEnd] === '\n') {
        removeEnd += 1
      }
      ms.remove(offset + extra.node.start, offset + removeEnd)
      edits.push({
        line: lineAt(fullSource, offset + extra.node.start),
        from: content.slice(extra.node.start, extra.node.end),
        to: '(merged import)',
      })
    }
  }

  function replaceIdentifier(node: AstNode, to: string) {
    if (node.start == null || node.end == null) {
      return
    }
    ms.overwrite(offset + node.start, offset + node.end, to)
    edits.push({
      line: lineAt(fullSource, offset + node.start),
      from: node.name,
      to,
    })
  }

  function walk(node: AstNode | null | undefined, parent?: AstNode, parentKey?: string) {
    if (!node || typeof node !== 'object') {
      return
    }

    if (node.type === 'ImportDeclaration') {
      return
    }

    if (node.type === 'TSTypeReference' && node.typeName?.type === 'Identifier') {
      const name = node.typeName.name as string
      const mapped = TYPE_RENAMES[name]
      if (mapped && !localDecls.has(name) && !aliasedImports.has(name)) {
        replaceIdentifier(node.typeName, mapped)
      }
      walk(node.typeParameters, node, 'typeParameters')

      return
    }

    if (node.type === 'TSTypeQuery' && node.exprName?.type === 'Identifier') {
      const name = node.exprName.name as string
      const mapped = VALUE_RENAMES[name]
      if (mapped && !localDecls.has(name) && !aliasedImports.has(name)) {
        replaceIdentifier(node.exprName, mapped)
      }
      walk(node.typeParameters, node, 'typeParameters')

      return
    }

    if (node.type === 'Identifier') {
      if (node.typeAnnotation) {
        walk(node.typeAnnotation, node, 'typeAnnotation')
      }
      const name = node.name as string
      const mapped = VALUE_RENAMES[name]
      if (!mapped || localDecls.has(name) || aliasedImports.has(name)) {
        return
      }
      // Skip non-reference identifier positions (property names, declarations, labels, params).
      if (
        (parent?.type === 'MemberExpression' && parentKey === 'property' && !parent.computed)
        || (parent?.type === 'OptionalMemberExpression' && parentKey === 'property' && !parent.computed)
        || (parent?.type === 'ObjectProperty' && parentKey === 'key' && !parent.computed)
        || (parent?.type === 'ObjectMethod' && parentKey === 'key' && !parent.computed)
        || (parent?.type === 'ClassMethod' && parentKey === 'key' && !parent.computed)
        || (parent?.type === 'ClassProperty' && parentKey === 'key' && !parent.computed)
        || (parent?.type === 'TSPropertySignature' && parentKey === 'key' && !parent.computed)
        || (parent?.type === 'VariableDeclarator' && parentKey === 'id')
        || (parent?.type === 'FunctionDeclaration' && parentKey === 'id')
        || (parent?.type === 'LabeledStatement' && parentKey === 'label')
      ) {
        return
      }
      if (parent?.type === 'ObjectProperty' && parent.shorthand && parentKey === 'value') {
        ms.overwrite(offset + node.start!, offset + node.end!, `${name}: ${mapped}`)
        edits.push({ line: lineAt(fullSource, offset + node.start!), from: name, to: mapped })

        return
      }
      replaceIdentifier(node, mapped)

      return
    }

    for (const key of Object.keys(node)) {
      if (key === 'loc' || key === 'start' || key === 'end' || key === 'extra') {
        continue
      }
      const child = node[key]
      if (Array.isArray(child)) {
        for (const item of child) {
          if (item && typeof item === 'object' && 'type' in item) {
            walk(item, node, key)
          }
        }
      } else if (child && typeof child === 'object' && 'type' in child) {
        walk(child, node, key)
      }
    }
  }

  walk(ast.program)
}

export function rewriteValidationSource(source: string, filename = 'file.ts') {
  if (!QUICK_PATTERN.test(source)) {
    return { code: source, edits: [] as ValidationEdit[] }
  }

  const ms = new MagicString(source)
  const edits: ValidationEdit[] = []

  if (filename.endsWith('.vue')) {
    const { descriptor } = parse(source, { filename })
    for (const block of [descriptor.script, descriptor.scriptSetup]) {
      if (block) {
        rewriteScriptBlock(ms, source, block.content, block.loc.start.offset, edits)
      }
    }
  } else {
    rewriteScriptBlock(ms, source, source, 0, edits)
  }

  return { code: ms.toString(), edits }
}
