import { klona } from 'klona/full'
import { isPlainObject } from '#layers/utilities/shared/utils/object-path'

export function mergeProp(defaults: unknown, override: unknown) {
  if (override === undefined) {
    return klona(defaults)
  }

  if (!isPlainObject(defaults) || !isPlainObject(override)) {
    return override
  }

  // Vue may already have supplied every field from the per-instance factory.
  let merged: Record<string, unknown> | undefined
  for (const key in defaults) {
    // Reading the value tracks deletion and explicit resets to undefined.
    if (Object.hasOwn(defaults, key) && override[key] === undefined && defaults[key] !== undefined) {
      merged ??= { ...override }
      merged[key] = klona(defaults[key])
    }
  }

  return merged ?? override
}
