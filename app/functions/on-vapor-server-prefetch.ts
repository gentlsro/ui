import { noop } from 'lodash-es'
import { onServerPrefetch } from 'vue'

// A server prefetch hook makes its component a useId() async boundary, so the
// client must mark the same boundary to hydrate matching ids. Nuxt's client
// stub for the hook, used by useAsyncData/useFetch and swapped in for direct
// onServerPrefetch() calls in production builds, only marks
// getCurrentInstance(), which is null in Vapor components. Vue's own hook
// targets the current Vapor instance. Nuxt rewrites every call through an
// onServerPrefetch import, aliased or not, but not calls through a local
// const. Keep this copy: calling the import directly breaks production.
const registerServerPrefetch = onServerPrefetch

/**
 * `onServerPrefetch` that keeps a Vapor component the same `useId()` boundary
 * on the client as on the server. Call it without a hook after `useAsyncData`
 * or `useFetch`, which register their own hook on the server.
 */
// @vapor-ready — Vue's hook targets the current VDOM or Vapor instance.
export function onVaporServerPrefetch(hook: () => unknown = noop) {
  registerServerPrefetch(hook)
}
