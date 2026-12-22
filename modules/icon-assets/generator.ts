import { join } from 'node:path'
import process from 'node:process'
import { loadCollectionFromFS } from '@iconify/utils/lib/loader/fs'
import { loadIcon } from '@iconify/utils/lib/loader/loader'
import { searchForIcon } from '@iconify/utils/lib/loader/modern'
import { FileSystemIconLoader } from '@iconify/utils/lib/loader/node-loaders'
import { getPossibleIconNames } from '@iconify/utils/lib/loader/utils'
import { encodeSvgForCss } from '@iconify/utils/lib/svg/encode-svg-for-css'
import type { IconifyLoaderOptions } from '@iconify/utils/lib/loader/types'

import type { IIconAssetProcessor, IIconCssObject } from './processor.ts'

/** An icon class's CSS: its own declarations, and those every mask icon has */
type IIconRule = {
  selector: string
  own: string
  shared?: string
}

/** An icon is `i-<collection>:<name>` (or `i-<collection>-<name>`): 1.2rem square, in the text colour if it has one */
const ICON_SCALE = 1.2
const ICON_UNIT = 'rem'

/** `i-lucide:check`, `i-lucide-alarm-clock`; not `hover:i-…` (an icon is not a utility, it takes no variant) */
const ICON_TOKEN = /(?<![\w:/.$-])i-[a-z\d]+(?:-[a-z\d]+)*(?::[a-z\d]+(?:-[a-z\d]+)*)?(?![\w:/-])/g

/** The longest collection prefix tried for a dashed name (`i-material-symbols-light-…`) */
const COLLECTION_NAME_PARTS_MAX = 3

export function extractIconNames(code: string) {
  return new Set(code.match(ICON_TOKEN) ?? [])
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
export function createIconCssGenerator(options: {
  cwd?: string
  layerRoots?: string[]
  processor?: IIconAssetProcessor
} = {}) {
  const cwd = options.cwd ?? process.cwd()
  const sources = [...new Set([cwd, ...options.layerRoots ?? []])].map(root => ({
    root,
    collections: new Map<string, ReturnType<typeof loadCollectionFromFS>>(),
  }))
  const loaderOptions: IconifyLoaderOptions = {
    addXmlNs: true,
    scale: ICON_SCALE,
    customCollections: {
      custom: FileSystemIconLoader(join(cwd, 'client/assets/icons'), svg => svg.replace(/[\r\n]/g, '')),
    },
    customizations: {
      trimCustomSvg: true,
      iconCustomizer(_collection, _icon, props) {
        props.width ??= `${ICON_SCALE}${ICON_UNIT}`
        props.height ??= `${ICON_SCALE}${ICON_UNIT}`
      },
    },
  }
  const rules = new Map<string, Promise<IIconRule | undefined>>()

  async function loadSvg(collection: string, name: string) {
    if (collection === 'custom') {
      return loadIcon(collection, name, loaderOptions)
    }

    for (const { root, collections } of sources) {
      // Share the first in-flight read across every icon in a cold scan.
      // Iconify resolves @iconify-json/<collection> first, then @iconify/json.
      let pending = collections.get(collection)
      if (!pending) {
        pending = loadCollectionFromFS(collection, false, undefined, root)
        collections.set(collection, pending)
      }

      const icons = await pending
      if (icons) {
        const svg = await searchForIcon(icons, collection, getPossibleIconNames(name), loaderOptions)
        if (svg) {
          return svg
        }
      }
    }
  }

  async function load(body: string) {
    if (body.includes(':')) {
      const [collection = '', name = ''] = body.split(':')
      const svg = await loadSvg(collection, name)

      return svg ? { collection, name, svg } : undefined
    }

    const parts = body.split('-')

    for (let count = Math.min(COLLECTION_NAME_PARTS_MAX, parts.length - 1); count >= 1; count--) {
      const collection = parts.slice(0, count).join('-')
      const name = parts.slice(count).join('-')
      const svg = await loadSvg(collection, name)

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

    const { '--icon': mask, ...shared } = css
    const selector = `.${escapeSelector(className)}`

    return mask === undefined
      ? { selector, own: toDeclarations(css) }
      : { selector, own: toDeclarations({ '--icon': mask }), shared: toDeclarations(shared) }
  }

  return {
    /** Adds the classes; resolves to whether one of them is a new icon */
    async add(classNames: Iterable<string>) {
      const added: Promise<IIconRule | undefined>[] = []

      for (const className of classNames) {
        if (!rules.has(className)) {
          const rule = build(className)
          rules.set(className, rule)
          added.push(rule)
        }
      }

      return (await Promise.all(added)).some(Boolean)
    },

    /**
     * A rule per icon, then what the mask icons share once, under all their classes: repeated in every rule, it was two
     * thirds of the icon CSS. A coloured icon keeps its whole rule: an app that inlines its `background` as important
     * would reset a size set in another one.
     */
    async css() {
      const entries = await Promise.all([...rules].map(async ([name, rule]) => [name, await rule] as const))
      const icons = entries
        .filter((entry): entry is readonly [string, IIconRule] => !!entry[1])
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([, rule]) => rule)
      const masks = icons.filter(icon => icon.shared)

      return [
        ...icons.map(icon => `${icon.selector}{${icon.own}}`),
        ...masks.length ? [`${masks.map(icon => icon.selector).join(',')}{${masks[0]!.shared}}`] : [],
      ].join('\n')
    },
  }
}
