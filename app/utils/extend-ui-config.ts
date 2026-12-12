import type { UIConfigSchema } from '../types/ui-config.type'

type Overrides = { [K in keyof UIConfigSchema]?: Partial<UIConfigSchema[K]> }

// Keep the exact defaults for withDefaults while checking extra keys alongside valid ones.
type CheckKeys<T, Schema> = T extends Record<string, unknown>
  ? Schema extends object
    ? { [K in keyof T]: K extends keyof Schema ? CheckKeys<T[K], NonNullable<Schema[K]>> : never }
    : unknown
  : unknown

export function extendUIConfig<T extends Overrides>(config: T & {
  [K in keyof T]: K extends keyof UIConfigSchema ? CheckKeys<T[K], UIConfigSchema[K]> : never
}): T {
  return config
}
