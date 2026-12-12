import { componentDefaults } from '$uiConfig'
import { klona } from 'klona/full'
import { mergeProp } from '../config/merge-prop'
import type { UIConfigSchema } from '../types/ui-config.type'

type ComponentName = {
  [K in keyof typeof componentDefaults]: typeof componentDefaults[K] extends { props: unknown } ? K : never
}[keyof typeof componentDefaults] & keyof UIConfigSchema

export function extendNestedComponentProps<
  T extends ComponentName,
  K extends keyof UIConfigSchema[T]['props'] & string,
>(
  componentName: T,
  propName: K,
  overrides: UIConfigSchema[T]['props'][K],
  options?: {
    mergeFnc?: (
      defaults: UIConfigSchema[T]['props'][K],
      override: UIConfigSchema[T]['props'][K],
    ) => UIConfigSchema[T]['props'][K]
  },
): UIConfigSchema[T]['props'][K] {
  const props: Record<string, unknown> = componentDefaults[componentName].props
  const defaults = props[propName] as UIConfigSchema[T]['props'][K]

  return options?.mergeFnc
    ? options.mergeFnc(klona(defaults), overrides)
    : mergeProp(defaults, overrides) as UIConfigSchema[T]['props'][K]
}
