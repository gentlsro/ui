/** Missing (legacy layout) leaves the bar alone. An empty list explicitly unpins everything. */
export function tableQuickFilterFields(value: unknown): string[] | undefined {
  if (Array.isArray(value) && value.every(field => typeof field === 'string')) {
    return [...new Set<string>(value)]
  }
}

export function tableLayoutQuickFilters(schema?: string) {
  const value = new URLSearchParams(schema).get('quickFilters')
  if (!value) {
    return
  }

  try {
    return tableQuickFilterFields(JSON.parse(value))
  } catch {
    return undefined
  }
}
