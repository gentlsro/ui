/**
 * The rows from the row with key `from` to the row with key `to` (both included, either way round), in the order of
 * `rows`. Keys compare as strings, as `data-key` holds them. Undefined when either row is not in `rows`
 */
export function tableRowRange<T>(rows: T[], payload: { key: string, from: string, to: string }) {
  const { key, from, to } = payload
  const fromIndex = rows.findIndex(row => String(get(row, key)) === from)
  const toIndex = rows.findIndex(row => String(get(row, key)) === to)

  if (fromIndex < 0 || toIndex < 0) {
    return
  }

  return rows.slice(Math.min(fromIndex, toIndex), Math.max(fromIndex, toIndex) + 1)
}
