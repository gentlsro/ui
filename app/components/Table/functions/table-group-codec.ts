// Types
import type { ITableGroupLevel, ITableGroupOrderBy } from '../types/table-group.type'

// The `group` URL param: `(started:year.desc,department.asc@count)`, `field[:by].direction[@count|@<field>]`.
// Characters the grammar uses are percent-encoded inside names, so any field or grouping id round-trips.
const FIELD_RESERVED = /[%,()@:]/g

const NAME_RESERVED = /[%,()@]/g

function escapeName(text: string, reserved: RegExp) {
  return text.replace(reserved, char => `%${char.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`)
}

function unescapeName(text: string): string | undefined {
  try {
    return decodeURIComponent(text)
  } catch {
    return undefined
  }
}

/** The `group` value for `levels`, or `''` without levels (write no param then). `by` is left out for `value` */
export function tableSerializeGroupBy(levels: readonly ITableGroupLevel[] | undefined): string {
  if (!levels?.length) {
    return ''
  }

  const parts = levels.map(level => {
    const by = level.by && level.by !== 'value' ? `:${escapeName(level.by, NAME_RESERVED)}` : ''
    let order = ''

    if (level.orderBy === 'count') {
      order = '@count'
    } else if (typeof level.orderBy === 'object' && typeof level.orderBy.field === 'string') {
      order = `@${escapeName(level.orderBy.field, NAME_RESERVED)}`
    }

    const direction = level.direction === 'desc' ? 'desc' : 'asc'

    return `${escapeName(level.field, FIELD_RESERVED)}${by}.${direction}${order}`
  })

  return `(${parts.join(',')})`
}

function parseLevel(part: string): Required<ITableGroupLevel> | undefined {
  const at = part.indexOf('@')
  const main = at === -1 ? part : part.slice(0, at)
  const order = at === -1 ? undefined : unescapeName(part.slice(at + 1))
  const dot = main.lastIndexOf('.')
  const direction = main.slice(dot + 1)

  if (dot === -1 || (direction !== 'asc' && direction !== 'desc')) {
    return undefined
  }

  const head = main.slice(0, dot)
  const colon = head.indexOf(':')
  const field = unescapeName(colon === -1 ? head : head.slice(0, colon))
  const by = colon === -1 ? 'value' : unescapeName(head.slice(colon + 1))

  if (!field || by === undefined || (at !== -1 && order === undefined)) {
    return undefined
  }

  let orderBy: ITableGroupOrderBy = 'key'

  if (order === 'count') {
    orderBy = 'count'
  } else if (order && order !== 'key') {
    orderBy = { field: order }
  }

  return { field, by: by || 'value', direction, orderBy }
}

/**
 * The levels of a `group` value, every field set. Lenient: a part without a valid direction or with a broken escape
 * is skipped. Columns and duplicates are `tableNormalizeGroupLevels`'s job
 */
export function tableParseGroupBy(text: string | null | undefined): Required<ITableGroupLevel>[] {
  if (!text) {
    return []
  }

  return text
    .replace(/[()]/g, '')
    .split(',')
    .flatMap(part => {
      const level = parseLevel(part.trim())

      return level ? [level] : []
    })
}
