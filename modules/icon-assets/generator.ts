import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import process from 'node:process'
import { FileSystemIconLoader } from '@iconify/utils/lib/loader/node-loaders'
import { loadNodeIcon } from '@iconify/utils/lib/loader/node-loader'
import { encodeSvgForCss } from '@iconify/utils/lib/svg/encode-svg-for-css'
import type { IconifyLoaderOptions } from '@iconify/utils/lib/loader/types'

import type { IIconAssetProcessor, IIconCssObject } from './processor.ts'

/** An icon is `i-<collection>:<name>` (or `i-<collection>-<name>`): 1.2rem square, in the text colour if it has one */
const ICON_SCALE = 1.2
const ICON_UNIT = 'rem'

/** `i-lucide:check`, `i-mdi-alarm`; not `hover:i-…` (an icon is not a utility, it takes no variant) */
const ICON_TOKEN = /(?<![\w:/.$-])i-[a-z\d]+(?:-[a-z\d]+)*(?::[a-z\d]+(?:-[a-z\d]+)*)?(?![\w:/-])/g

/** The longest collection prefix tried for a dashed name (`i-material-symbols-light-…`) */
const COLLECTION_NAME_PARTS_MAX = 3

export function extractIconNames(code: string) {
  return new Set(code.match(ICON_TOKEN) ?? [])
}

function loadCollectionNames() {
  const require = createRequire(import.meta.url)

  try {
    return Object.keys(JSON.parse(readFileSync(require.resolve('@iconify/json/collections.json'), 'utf8')))
  } catch {
    return []
  }
}

function escapeSelector(className: string) {
  return className.replace(/[^\w-]/g, char => `\\${char}`)
}

function toDeclarations(css: IIconCssObject) {
  return Object.entries(css).map(([property, value]) => `${property}:${value};`).join('')
}

/**
 * The icon classes of the sources, as CSS: each class the sources name and Iconify (or the app's `custom` collection
 * in `client/assets/icons`) knows. `processor` moves each SVG out of the stylesheet (`createIconAssetProcessor`).
 */
export function createIconCssGenerator(options: { cwd?: string, processor?: IIconAssetProcessor } = {}) {
  const cwd = options.cwd ?? process.cwd()
  const customCollections = {
    custom: FileSystemIconLoader(join(cwd, 'client/assets/icons'), svg => svg.replace(/[\r\n]/g, '')),
  }
  const collections = new Set([...loadCollectionNames(), ...Object.keys(customCollections)])
  const loaderOptions: IconifyLoaderOptions = {
    addXmlNs: true,
    scale: ICON_SCALE,
    customCollections,
    warn: undefined,
    customizations: {
      trimCustomSvg: true,
      iconCustomizer(_collection, _icon, props) {
        props.width ??= `${ICON_SCALE}${ICON_UNIT}`
        props.height ??= `${ICON_SCALE}${ICON_UNIT}`
      },
    },
  }
  const rules = new Map<string, Promise<string | undefined>>()

  async function load(body: string) {
    if (body.includes(':')) {
      const [collection = '', name = ''] = body.split(':')
      const svg = collections.has(collection) ? await loadNodeIcon(collection, name, loaderOptions) : undefined

      return svg ? { collection, name, svg } : undefined
    }

    const parts = body.split('-')

    for (let count = COLLECTION_NAME_PARTS_MAX; count >= 1; count--) {
      const collection = parts.slice(0, count).join('-')

      if (!collections.has(collection) || count === parts.length) {
        continue
      }

      const name = parts.slice(count).join('-')
      const svg = await loadNodeIcon(collection, name, loaderOptions)

      if (svg) {
        return { collection, name, svg }
      }
    }
  }

  async function build(className: string) {
    const icon = await load(className.slice(2))

    if (!icon) {
      return
    }

    const url = `url("data:image/svg+xml;utf8,${encodeSvgForCss(icon.svg)}")`
    const size = { width: `${ICON_SCALE}${ICON_UNIT}`, height: `${ICON_SCALE}${ICON_UNIT}` }
    const css: IIconCssObject = icon.svg.includes('currentColor')
      ? {
          '--icon': url,
          '-webkit-mask': 'var(--icon) no-repeat',
          'mask': 'var(--icon) no-repeat',
          '-webkit-mask-size': '100% 100%',
          'mask-size': '100% 100%',
          'background-color': 'currentColor',
          'color': 'inherit',
          ...size,
        }
      : {
          'background': `${url} no-repeat`,
          'background-size': '100% 100%',
          'background-color': 'transparent',
          ...size,
        }

    options.processor?.(css, icon)

    return `.${escapeSelector(className)}{${toDeclarations(css)}}`
  }

  return {
    /** Adds the classes; resolves to whether one of them is a new icon */
    async add(classNames: Iterable<string>) {
      const added: Promise<string | undefined>[] = []

      for (const className of classNames) {
        if (!rules.has(className)) {
          const rule = build(className).catch(() => undefined)
          rules.set(className, rule)
          added.push(rule)
        }
      }

      return (await Promise.all(added)).some(Boolean)
    },

    async css() {
      const entries = await Promise.all([...rules].map(async ([name, rule]) => [name, await rule] as const))

      return entries
        .filter((entry): entry is readonly [string, string] => !!entry[1])
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([, rule]) => rule)
        .join('\n')
    },
  }
}
