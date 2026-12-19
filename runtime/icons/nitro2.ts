import { useNitroApp } from 'nitropack/runtime'

export { defineCachedFunction } from 'nitropack/runtime'

export const serverFetch: typeof fetch = (request, init) => useNitroApp().localFetch(request, init)
