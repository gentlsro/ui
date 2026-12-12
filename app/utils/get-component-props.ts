import { componentDefaults, uiConfig } from '$uiConfig'
import type { IUIConfig } from '$uiConfig'
import type { UIConfigSchema } from '../types/ui-config.type'
import { mergeProp } from '../config/merge-prop'

type ConfigKeys<Field extends string> = {
  [K in keyof IUIConfig]: IUIConfig[K] extends Record<Field, unknown> ? K : never
}[keyof IUIConfig]

type ComponentName = ConfigKeys<'props'>
type MergedName = ConfigKeys<'merge'> & ComponentName & keyof UIConfigSchema

type MergeKey<T> = T extends { merge: (infer K)[] } ? K : never

type MergedProps<T extends MergedName> = Pick<
  UIConfigSchema[T]['props'],
  Extract<MergeKey<IUIConfig[T]>, keyof UIConfigSchema[T]['props']>
>

/** Pick a subset when the component declares only some of the configured props. */
export function getComponentProps<T extends ComponentName>(
  componentName: T,
): IUIConfig[T]['props']
export function getComponentProps<T extends ComponentName, K extends keyof IUIConfig[T]['props']>(
  componentName: T,
  keys: readonly K[],
): Pick<IUIConfig[T]['props'], K>
export function getComponentProps(componentName: ComponentName, keys?: readonly string[]) {
  const props: Record<string, unknown> = uiConfig[componentName].props

  if (!keys) {
    return props
  }

  const picked: Record<string, unknown> = {}
  for (const key of keys) {
    if (Object.hasOwn(props, key)) {
      picked[key] = props[key]
      const marker = `__skip_${key}`
      if (props[marker]) {
        picked[marker] = true
      }
    }
  }

  return picked
}

export function getComponentMergedProps<T extends MergedName>(
  componentName: T,
  props: Record<string, unknown>,
): MergedProps<T> {
  const defaults: Record<string, unknown> = componentDefaults[componentName].props
  const merged: Record<string, unknown> = {}

  for (const key of uiConfig[componentName].merge) {
    merged[key] = mergeProp(defaults[key], props[key])
  }

  return merged as MergedProps<T>
}
