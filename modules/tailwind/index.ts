import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import { addPluginTemplate, addTemplate, addVitePlugin, createResolver, defineNuxtModule } from 'nuxt/kit'
import { glob } from 'tinyglobby'
import type { Plugin, ViteDevServer } from 'vite'

import { createIconCssGenerator, extractIconNames } from '../icon-assets/generator.ts'
import { iconAssetProcessor } from '../icon-assets/processor.ts'
import { BRAND_COLORS, brandDerivedTheme, brandTheme } from './theme.ts'

export type ModuleOptions = {
  /**
   * The brand and status colours, as hex. `primary`, `secondary`, `tertiary`, `positive`, `negative`, `warning` and
   * `info` become `rgb(var(--color-<name>-rgb, <channels>))`, so a scope can set the channels; the rest are used as
   * they are. `useColors()` reads them too
   */
  colors: Record<string, string>
  /** Also load gentl UI's old UnoCSS names (`app/css/legacy.css`) for templates that still use them */
  legacy: boolean
}

const { resolve } = createResolver(import.meta.url)
// Tailwind comes with this layer, and an app cannot always resolve it (Bun's isolated installs)
const { resolve: resolvePackage } = createRequire(import.meta.url)

/** Icon classes no source names literally: the locale flags (`nuxt.config`), the Stepper's default icons */
const ICON_SAFELIST = ['i-emojione:flag-for-united-kingdom', 'i-emojione:flag-for-czechia', 'i-lucide:check', 'i-lucide:x']

const SOURCE_FILES = ['**/*.{vue,ts,tsx,js,jsx,mjs,cjs,md,mdx,html}']
const IGNORED = ['**/node_modules/**', '**/.nuxt/**', '**/.output/**', '**/dist/**', '**/coverage/**', '**/playwright-report/**', '**/test-results/**', '**/*.d.ts']
const SOURCE_FILE = /\.(?:vue|[cm]?[jt]sx?|mdx?|html)$/
/**
 * Not scanned for icons, as UnoCSS only saw the client's modules: an icon that a layer's server, tests, scripts,
 * tooling or docs name is fetched at runtime (`/_icons/<name>.svg`), not built into the stylesheet. The folders are
 * the layer root's own (`app/pages/docs/` is still scanned)
 */
const ICON_IGNORED = [...IGNORED, 'server/**', 'tests/**', 'test/**', 'scripts/**', 'tooling/**', 'docs/**', '**/*.{spec,test}.*']
/** `path` is relative to its layer's root */
const isIgnoredForIcons = (path: string) => /^(?:server|tests?|scripts|tooling|docs)\/|(?:^|\/)(?:node_modules|\.nuxt|\.output)\/|\.(?:spec|test)\./.test(path)

/** UnoCSS's `light` and `dark` palettes (Tailwind 4 has neither), kept for `useColors()` */
const LEGACY_PALETTES = {
  light: {
    50: 'oklch(99.4% 0 0)',
    100: 'oklch(99.11% 0 0)',
    200: 'oklch(98.51% 0 0)',
    300: 'oklch(98.16% 0.0017 247.84)',
    400: 'oklch(97.31% 0 0)',
    500: 'oklch(96.12% 0 0)',
    600: 'oklch(96.32% 0.0034 247.86)',
    700: 'oklch(94.17% 0.0052 247.88)',
    800: 'oklch(91.09% 0.007 247.9)',
    900: 'oklch(90.72% 0.0051 228.82)',
    950: 'oklch(89.23% 0.006 239.83)',
  },
  dark: {
    50: 'oklch(40.91% 0 0)',
    100: 'oklch(35.62% 0 0)',
    200: 'oklch(31.71% 0 0)',
    300: 'oklch(29.72% 0 0)',
    400: 'oklch(25.2% 0 0)',
    500: 'oklch(23.93% 0 0)',
    600: 'oklch(22.73% 0.0038 286.09)',
    700: 'oklch(22.21% 0 0)',
    800: 'oklch(20.9% 0 0)',
    900: 'oklch(16.84% 0 0)',
    950: 'oklch(13.44% 0 0)',
  },
}

/** Tailwind's palette as `{ red: { 50: 'oklch(…)', …, DEFAULT: <400> } }`, the shape `useColors()` reads */
function paletteJson(colors: Record<string, string>) {
  const theme = readFileSync(resolvePackage('tailwindcss/theme.css'), 'utf8')
  const palette: Record<string, string | Record<string, string>> = {}

  for (const [, name, shade, value] of theme.matchAll(/--color-([a-z]+)(?:-(\d+))?: ([^;]+);/g)) {
    if (!shade) {
      palette[name!] = value!.trim()
      continue
    }

    const scale = (palette[name!] ??= {}) as Record<string, string>
    scale[shade] = value!.trim()
  }

  for (const [name, scale] of Object.entries({ ...LEGACY_PALETTES })) {
    palette[name] = { ...scale }
  }

  for (const scale of Object.values(palette)) {
    if (typeof scale === 'object' && scale[400]) {
      scale.DEFAULT = scale[400]
    }
  }

  return { ...palette, ...colors }
}

/**
 * Tailwind 4 for the app and every layer it extends: `@tailwindcss/vite`, one stylesheet (Tailwind's theme, the
 * brand colours, each layer's `app/css/tailwind.css` from the base up, the utilities, `@source` over every layer) and
 * the icon classes (`i-<collection>:<name>`, `../icon-assets`), loaded where UnoCSS's stylesheet was: after the
 * `css` option's files, before the components' own styles.
 */
export default defineNuxtModule<ModuleOptions>({
  meta: { name: 'gentl-ui-tailwind', configKey: 'uiTheme' },
  defaults: {
    colors: { ...BRAND_COLORS },
    legacy: false,
  },
  setup(options, nuxt) {
    const roots = [...new Set(nuxt.options._layers.map(layer => layer.cwd))]
    // (the base layer first, so the app's own tokens come last and win)
    const layerStyles = roots.toReversed()
      .map(root => join(root, 'app/css/tailwind.css'))
      .filter(path => existsSync(path))

    if (options.legacy) {
      layerStyles.splice(layerStyles.indexOf(resolve('../../app/css/tailwind.css')) + 1, 0, resolve('../../app/css/legacy.css'))
    }
    // (absolute: in a build Nuxt serves the entry as a virtual module, with no directory of its own)
    const toEntry = (path: string) => JSON.stringify(path.replaceAll('\\', '/'))

    // (a template, so Nuxt writes it again after clearing the build directory for a build)
    const { dst: entry } = addTemplate({
      filename: 'gentl-ui/tailwind.css',
      write: true,
      getContents: () => [
        `@import ${toEntry(resolvePackage('tailwindcss/theme.css'))} layer(theme);`,
        brandTheme(options.colors),
        ...layerStyles.map(path => `@import ${toEntry(path)};`),
        brandDerivedTheme(options.colors),
        `@import ${toEntry(resolvePackage('tailwindcss/utilities.css'))};`,
        ...roots.map(root => `@source ${toEntry(root)};`),
        // (`collapse` is the Collapse component's class, not `visibility: collapse`)
        '@source not inline(\'collapse\');',
        '',
      ].join('\n'),
    })

    // `useColors()` reads the palette from the app's build directory: the layer can be an installed package
    addTemplate({
      filename: 'gentl-ui/colors.ts',
      write: true,
      getContents: () => `export default ${JSON.stringify(paletteJson(options.colors), null, 2)}\n`,
    })

    // (two copies of Vite+'s core types compare too deep to check)
    addVitePlugin(tailwindcss() as unknown as Parameters<typeof addVitePlugin>[0])

    const icons = createIconCssGenerator({
      cwd: nuxt.options.rootDir,
      layerRoots: roots,
      processor: iconAssetProcessor,
    })
    const ICONS_ID = 'virtual:gentl-ui-icons.css'
    // (a path-like id, as UnoCSS's `/__uno.css`: Vite serves and links it like a file)
    const RESOLVED_ICONS_ID = '/__gentl-ui-icons.css'
    const servers = new Set<ViteDevServer>()
    let scanned: Promise<unknown> | undefined

    function scan() {
      scanned ??= Promise.all(roots.map(async root => {
        const files = await glob(SOURCE_FILES, { cwd: root, ignore: ICON_IGNORED, absolute: true })
        const names = new Set(ICON_SAFELIST)

        for (const file of files) {
          for (const name of extractIconNames(readFileSync(file, 'utf8'))) {
            names.add(name)
          }
        }

        await icons.add(names)
      }))

      return scanned
    }

    const iconsPlugin: Plugin = {
      name: 'gentl-ui:icons',
      enforce: 'pre',
      configureServer(server) {
        servers.add(server)
        server.httpServer?.once('close', () => servers.delete(server))
      },
      resolveId(id) {
        const [path] = id.split('?')

        return path === ICONS_ID || path === RESOLVED_ICONS_ID ? id.replace(path!, RESOLVED_ICONS_ID) : undefined
      },
      async load(id) {
        if (id.split('?')[0] !== RESOLVED_ICONS_ID) {
          return
        }

        await scan()

        return icons.css()
      },
      // A source that names a new icon reloads the icon stylesheet
      async handleHotUpdate({ file, read }) {
        const root = roots.find(root => file.startsWith(`${root}/`))

        if (!SOURCE_FILE.test(file) || !root || isIgnoredForIcons(file.slice(root.length + 1))) {
          return
        }

        await scan()

        if (await icons.add(extractIconNames(await read()))) {
          for (const server of servers) {
            const module = server.moduleGraph.getModuleById(RESOLVED_ICONS_ID)

            if (module) {
              await server.reloadModule(module)
            }
          }
        }
      },
    }

    addVitePlugin(iconsPlugin)

    addPluginTemplate({
      filename: 'gentl-ui-styles.mjs',
      getContents: () => [
        `import ${JSON.stringify(ICONS_ID)}`,
        `import ${JSON.stringify(entry)}`,
        'import { defineNuxtPlugin } from \'#imports\'',
        'export default defineNuxtPlugin(() => {})',
      ].join('\n'),
    })
  },
})
