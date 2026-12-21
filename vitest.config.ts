import { fileURLToPath } from 'node:url'
import { defineVitestConfig } from '@nuxt/test-utils/config'

// The specs run inside a Nuxt app made of this layer alone (auto-imports, plugins, translations): `bun run test`.
// `pages`: the layer has no pages of its own, and links need the router its apps have
export default defineVitestConfig({
  test: {
    root: fileURLToPath(new URL('.', import.meta.url)),
    environment: 'nuxt',
    environmentOptions: { nuxt: { overrides: { pages: true } } },
    include: ['app/**/*.spec.ts', 'modules/**/*.spec.ts', 'test/**/*.test.ts'],
    clearMocks: false,
  },
})
