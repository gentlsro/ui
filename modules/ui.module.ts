import { addTemplate, createResolver, defineNuxtModule } from 'nuxt/kit'
import type { Nuxt } from 'nuxt/schema'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const { resolve } = createResolver(import.meta.url)
const currentDir = resolve('..')

const UI_CONFIG = '#build/uiConfig.ts'

function setAliasPaths(nuxt: Nuxt, alias: string, tsPath: string) {
  nuxt.options.typescript.tsConfig ??= {}
  nuxt.options.typescript.tsConfig.compilerOptions ??= {}
  nuxt.options.typescript.tsConfig.compilerOptions.paths ??= {}
  nuxt.options.typescript.tsConfig.compilerOptions.paths[alias] = [tsPath]
}

function generateUIConfigCode(configPaths: { path: string }[]) {
  return `import { cloneDeep } from 'lodash-es'
import { customDefu } from '#layers/utilities/app/utils/custom-defu'
${configPaths.map(({ path }, idx) => `import config${idx} from '${path}'`).join('\n')}

const uiConfigMerged = customDefu(${configPaths.map((_, idx) => `config${idx}`).join(', ')})

type WrapObjects<T> = {
  [K in keyof T]: T[K] extends Array<any> | object
    ? T[K] extends null
      ? null
      : () => T[K]
    : T[K];
}

function wrapObjects<T extends Record<string, any>>(obj: T): WrapObjects<T> {
  const result = {} as WrapObjects<T>

  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      const value = obj[key]

      if (Array.isArray(value) || (typeof value === 'object' && value !== null)) {
        (result as any)[key] = () => cloneDeep(value)
      } else {
        (result as any)[key] = value
      }
    }
  }

  return result
}

type WrapProps<T> = {
  [K in keyof T]: T[K] extends { props: infer P }
    ? { props: WrapObjects<P> } & Omit<T[K], "props">
    : T[K];
};

function wrapProps<T extends Record<string, any>>(obj: T): WrapProps<T> {
  const result = {} as WrapProps<T>;

  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      const value = obj[key];

      if (
        typeof value === "object" &&
        value !== null &&
        "props" in value &&
        typeof value.props === "object" &&
        value.props !== null
      ) {
        (result as any)[key] = {
          ...value,
          props: wrapObjects(value.props),
        };
      } else {
        (result as any)[key] = value;
      }
    }
  }

  return result;
}

export const uiConfig = wrapProps(uiConfigMerged)

export type IUIConfig = typeof uiConfig
export default uiConfig
`
}

export default defineNuxtModule({
  setup: async (_, nuxt) => {
    console.log('✔ Process UI...')

    // Mount the shared tooltip bubble and notifications once, next to the consumer's App and, because Nuxt renders
    // its error page instead of the App, next to the error page too. Files on disk, not templates: in development
    // Vue's component tracer adds a relative import to every component, which a virtual template's id cannot resolve
    const appHostPath = join(nuxt.options.buildDir, 'ui-app.vue')
    const errorHostPath = join(nuxt.options.buildDir, 'ui-error.vue')
    const tooltipHostPath = resolve('../app/components/Tooltip/TooltipHost.vue')
    const notificationsPath = resolve('../app/components/Notification/Notifications.vue')

    // Returns the host path that replaces `componentPath`; Nuxt passes the error page its `error` prop, forwarded as
    // attributes because the host has several roots
    function writeHost(componentPath: string, hostPath: string) {
      if (componentPath !== hostPath) {
        mkdirSync(dirname(hostPath), { recursive: true })
        writeFileSync(hostPath, `<script setup>
import Page from ${JSON.stringify(componentPath)}
import TooltipHost from ${JSON.stringify(tooltipHostPath)}
import Notifications from ${JSON.stringify(notificationsPath)}

defineOptions({ inheritAttrs: false })
</script>

<template>
  <TooltipHost />
  <Notifications />
  <Page v-bind="$attrs" />
</template>
`)
      }

      return hostPath
    }

    nuxt.hook('app:resolve', app => {
      // Preserve Nuxt's resolved app and error page, including consumer overrides, across rebuilds.
      if (app.mainComponent) {
        app.mainComponent = writeHost(app.mainComponent, appHostPath)
      }

      if (app.errorComponent) {
        app.errorComponent = writeHost(app.errorComponent, errorHostPath)
      }
    })

    const configPaths = nuxt.options._layers
      .map(layer => {
        const isBase = layer.cwd === currentDir
        const configPath = isBase ? 'config' : 'ui-config'

        return { path: resolve(layer.cwd, 'app', configPath) }
      })
      .filter(({ path }) => existsSync(`${path}.ts`))

    const configCode = generateUIConfigCode(configPaths)

    addTemplate({
      filename: 'uiConfig.ts',
      write: true,
      getContents: () => configCode,
    })

    setAliasPaths(nuxt, '$uiConfig', './uiConfig.ts')

    nuxt.hook('vite:extendConfig', config => {
      if (config.resolve) {
        config.resolve.alias = {
          ...config.resolve.alias,
          $uiConfig: UI_CONFIG,
        }
      }
    })
  },
})
