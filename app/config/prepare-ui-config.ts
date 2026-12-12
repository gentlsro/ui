import { klona } from 'klona/full'

type VueDefault<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends object ? () => T : T

type PreparedConfig<T> = {
  [K in keyof T]: T[K] extends { props: infer P }
    ? Omit<T[K], 'props'> & { props: { [Key in keyof P]: VueDefault<P[Key]> } }
    : T[K]
}

/** Keep callbacks intact. Vue calls object and array factories once per owner. */
export function prepareUIConfig<T extends Record<string, unknown>>(config: T) {
  const result: Record<string, unknown> = {}

  for (const [name, section] of Object.entries(config)) {
    if (!section || typeof section !== 'object' || !('props' in section)
      || !section.props || typeof section.props !== 'object') {
      result[name] = section
      continue
    }

    const props: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(section.props)) {
      // Vue's mergeDefaults reads this compiler marker for destructured
      // callback defaults. Union props otherwise invoke them as factories.
      if (typeof value === 'function') {
        props[`__skip_${key}`] = true
      }
      props[key] = value && typeof value === 'object' ? () => klona(value) : value
    }

    result[name] = { ...section, props }
  }

  return result as PreparedConfig<T>
}
