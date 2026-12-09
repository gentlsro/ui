// The pure part of the Table's row detail (as gentl-solid's `table-detail-model.ts`): the `expandedKeys` updates, what
// "Show all details" opens, and the detail rows each body line comes after (for `aria-rowindex`). Keys compare as
// strings, as the selection's do.

type Key = string | number

/** "Show all details" opens at most this many rows */
export const TABLE_DETAIL_EXPAND_ALL_LIMIT = 50

/** The toggle column's field and width */
export const TABLE_DETAIL_FIELD = '_expandable'
export const TABLE_DETAIL_WIDTH = '32px'

/**
 * `expandedKeys` after a row opens or closes. Opening an open key, or closing a closed one, returns `current` itself.
 * Without `multi` an opened key is the only one.
 */
export function tableNextExpandedKeys(
  current: readonly Key[],
  key: Key,
  options: { open: boolean, multi: boolean },
): readonly Key[] {
  const id = String(key)
  const has = current.some(item => String(item) === id)

  if (options.open) {
    if (!options.multi) {
      return has && current.length === 1 ? current : [key]
    }

    return has ? current : [...current, key]
  }

  return has ? current.filter(item => String(item) !== id) : current
}

/**
 * What "Show all details" opens: the first `limit` expandable rows (in the order given, the display order), without
 * those already open. `capped`: more rows could open than `limit` allows.
 */
export function tableExpandAllKeys<R>(
  rows: readonly R[],
  options: { keyOf: (row: R) => Key, expandable: (row: R) => boolean, open: ReadonlySet<string>, limit: number },
): { rows: R[], capped: boolean } {
  const expandable = rows.filter(options.expandable)
  const chosen = expandable.slice(0, Math.max(0, options.limit))

  return {
    rows: chosen.filter(row => !options.open.has(String(options.keyOf(row)))),
    capped: expandable.length > chosen.length,
  }
}

/**
 * The open detail rows before each row: `offsets[i]` counts the open rows before row `i`, and `offsets[rows.length]`
 * all of them, so a row's `aria-rowindex` adds it and the totals row comes after them. `undefined` when no row is
 * open: the row indices stay as they are.
 */
export function tableDetailLineOffsets<R>(
  rows: readonly R[],
  isOpen: (row: R) => boolean,
): Int32Array | undefined {
  const offsets = new Int32Array(rows.length + 1)
  let open = 0

  for (let index = 0; index < rows.length; index++) {
    offsets[index] = open

    if (isOpen(rows[index]!)) {
      open++
    }
  }

  offsets[rows.length] = open

  return open ? offsets : undefined
}

/**
 * The panel's element id: the Table's id, then the key URI-encoded (an id holds no spaces, and two keys never meet in
 * one id)
 */
export function tableDetailId(tableId: string, key: Key) {
  return `${tableId}-detail-${encodeURIComponent(String(key))}`
}
