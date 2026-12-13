// @vapor-ready
/**
 * The keys a Selector's value holds: an option object gives its `optionKey`, a key stays as it is. Empty values
 * (`null`, `undefined`, `''` and the `emptyValue`) hold no key
 */
export function getSelectorValueKeys(payload: {
  value: unknown
  optionKey: string
  emptyValue?: unknown
}): string[] {
  const { value, optionKey, emptyValue } = payload

  if (isNil(value) || value === emptyValue) {
    return []
  }

  return (Array.isArray(value) ? value : [value])
    .map(item => typeof item === 'object' && !isNil(item) ? get(item, optionKey) : item)
    .filter(key => !isNil(key) && key !== '')
    .map(key => String(key))
}

/**
 * Every option known by key, so a selected key keeps its label once the options no longer hold it (a remote search
 * replaced them, the menu cleared them on hide). The options seen stay in a cache, which keeps only the options that
 * are still current or selected: it does not grow with every search
 *
 * Precedence, lowest first: `initialMap`, the cached options, the selected option objects, the current options
 * (the options and the added items)
 */
export function createSelectorOptionCache() {
  let seen = new Map<string, IItem>()

  return function resolve(payload: {
    options: IItem[]
    addedItems?: IItem[]
    initialMap?: Record<string, IItem>
    value: unknown
    optionKey: string
    emptyValue?: unknown
  }): Record<string, IItem> {
    const { options, addedItems = [], initialMap = {}, value, optionKey, emptyValue } = payload
    const current = new Map<string, IItem>()

    for (const option of [...addedItems, ...options]) {
      // A created item (`_isCreate`) stands for its `ref`
      const item = '_isCreate' in option ? option.ref : option
      const key = get(item, optionKey)

      if (!isNil(key)) {
        current.set(String(key), item)
      }
    }

    const selectedKeys = new Set(getSelectorValueKeys({ value, optionKey, emptyValue }))
    const nextSeen = new Map<string, IItem>()

    for (const [key, option] of seen) {
      if (selectedKeys.has(key)) {
        nextSeen.set(key, option)
      }
    }

    for (const [key, option] of current) {
      nextSeen.set(key, option)
    }

    seen = nextSeen

    const byKey: Record<string, IItem> = { ...initialMap }

    for (const [key, option] of seen) {
      byKey[key] = option
    }

    const values = Array.isArray(value) ? value : [value]

    for (const item of values) {
      if (typeof item === 'object' && !isNil(item) && !isNil(get(item, optionKey))) {
        byKey[String(get(item, optionKey))] = item
      }
    }

    for (const [key, option] of current) {
      byKey[key] = option
    }

    return byKey
  }
}
