import type { VaporComponent } from 'vue'
import { defineAsyncComponent, defineVaporAsyncComponent, markRaw } from 'vue'

type ComponentModule = { default: VaporComponent } | VaporComponent
type ComponentLoader = () => Promise<ComponentModule>

// Servers render Vapor SFCs with the VDOM SSR renderer, so Vue's Node entry
// maps defineVaporAsyncComponent to defineAsyncComponent. Nuxt's dev SSR loads
// Vue's bundler build instead, whose Vapor wrapper needs runtime-core exports
// missing from its CommonJS build. Both wrappers are the same useId() boundary.
const defineAsync = (import.meta.server
  ? defineAsyncComponent
  : defineVaporAsyncComponent) as typeof defineVaporAsyncComponent

const componentLoaders = import.meta.glob('../components/**/*.vue') as Record<string, ComponentLoader>
const componentCache = new Map<string, VaporComponent>()
const loaderPathByKey = new Map<string, string[]>()

function toLookupKey(value: string) {
  const fileName = value
    .replace(/\\/g, '/')
    .split('/')
    .pop()
    ?.replace(/\.vue$/i, '')
    ?? value

  return fileName.replace(/[-_]/g, '').toLowerCase()
}

for (const path of Object.keys(componentLoaders)) {
  const key = toLookupKey(path)
  const list = loaderPathByKey.get(key) ?? []
  list.push(path)
  loaderPathByKey.set(key, list)
}

/**
 * Resolves a component by name from the UI component folder.
 * Uses async components to keep Vite chunk-splitting intact.
 */
export function resolveRegisteredComponent(name: string): VaporComponent | string {
  const cacheKey = toLookupKey(name)
  const cached = componentCache.get(cacheKey)

  if (cached) {
    return cached
  }

  const possiblePaths = loaderPathByKey.get(cacheKey)

  if (!possiblePaths?.length) {
    // Keep native tags (div/span/...) and unknown names untouched.
    return name
  }

  if (possiblePaths.length > 1) {
    console.warn(`[UI] Multiple components match "${name}". Using "${possiblePaths[0]}".`)
  }

  const selectedPath = possiblePaths[0]
  const loader = componentLoaders[selectedPath as keyof typeof componentLoaders]

  const component = markRaw(defineAsync(async () => {
    const mod = await loader?.()

    if (mod && typeof mod === 'object' && 'default' in mod) {
      return mod.default
    }

    return mod as VaporComponent
  }))

  componentCache.set(cacheKey, component)

  return component
}
