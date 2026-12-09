import { ComparatorEnum } from '$comparatorEnum'
// Types
import type { IQueryBuilderGroup } from '../../QueryBuilder/types/query-builder-group-props.type'
import type { IQueryBuilderItem } from '../../QueryBuilder/types/query-builder-item-props.type'
import type { IQueryBuilderRow } from '../../QueryBuilder/types/query-builder-row-props.type'

// Models
import type { TableColumn } from '../models/table-column.model'

// Constants
import type { ITableProps } from '../types/table-props.type'

// Constants
const SELECTOR_COMPARATORS = getSelectorComparators()
const AND_CONDITION = 'AND'
const OR_CONDITION = 'OR'
const NOT_AND_CONDITION = 'NOT_AND'
const NOT_OR_CONDITION = 'NOT_OR'
const GROUP_CONDITIONS = [
  NOT_AND_CONDITION,
  NOT_OR_CONDITION,
  AND_CONDITION,
  OR_CONDITION,
] as const

/**
 * Groups nested deeper than this are dropped. The parse is recursive and runs
 * on URLs during SSR, so a crafted URL must not exhaust the stack
 */
const MAX_GROUP_DEPTH = 32

/** Characters after which a `]` closes a bracket, see `findBracketEnd` */
const BRACKET_END_FOLLOWERS = new Set(['.', ',', ')', '['])

// Temporary variables
let columnsByField: Record<string, TableColumn<any>> = {}
let columnsByFilterField: Record<string, TableColumn<any>> = {}

/**
 * Will generate the appropriate path for the current row
 * The result will look like this: `0.children.1.children.2`
 */
/**
 * Splits a list value on its commas. The serializer escapes a comma or a backslash inside an item with a backslash,
 * so `(a\,b,c)` reads as `a,b` and `c`
 */
function splitListValue(text: string): string[] {
  const values: string[] = []
  let current = ''

  for (let idx = 0; idx < text.length; idx++) {
    const char = text[idx]!

    if (char === '\\' && idx + 1 < text.length) {
      current += text[++idx]
    } else if (char === ',') {
      values.push(current)
      current = ''
    } else {
      current += char
    }
  }

  values.push(current)

  return values
}

function generatePath(parentPath: string, idx: number): string {
  return parentPath ? `${parentPath}.children.${idx}` : `${idx}`
}

/**
 * The index of the `]` that closes the bracket opened at `idx`, or -1 when it
 * is not closed. Values are written into brackets unescaped, so `,`, `(` and
 * `)` inside a bracket belong to the value, and a `]` closes the bracket only
 * where a delimiter or the end of the string follows it
 */
function findBracketEnd(filterStr: string, idx: number): number {
  for (let i = idx + 1; i < filterStr.length; i++) {
    const isLast = i === filterStr.length - 1

    if (filterStr[i] === ']' && (isLast || BRACKET_END_FOLLOWERS.has(filterStr[i + 1]!))) {
      return i
    }
  }

  return -1
}

/**
 * For a bracket that opens at `idx`, the index of its closing `]`, so a scan
 * that steps forward from it skips the whole bracket. An unclosed bracket
 * takes the rest of the string. Any other character keeps `idx`
 */
function skipBracket(filterStr: string, idx: number): number {
  if (filterStr[idx] !== '[') {
    return idx
  }

  const endIdx = findBracketEnd(filterStr, idx)

  return endIdx === -1 ? filterStr.length : endIdx
}

function extractBracketContents(input: string): string[] {
  const results: string[] = []

  for (let i = 0; i < input.length; i++) {
    if (input[i] !== '[') {
      continue
    }

    const endIdx = findBracketEnd(input, i)

    if (endIdx === -1) {
      break
    }

    // An empty bracket carries no value
    if (endIdx > i + 1) {
      results.push(input.slice(i + 1, endIdx))
    }

    i = endIdx
  }

  return results
}

/**
 * Extract the filter query parameter from URLSearchParams
 */
function extractFilterFromSearchParams(
  searchParams: URLSearchParams,
  key = 'filters',
  modifyFnc?: (queryString: string, key: string) => string,
): string | null {
  let paramsString = searchParams.get(key)

  if (!paramsString) {
    return null
  }

  paramsString = modifyFnc?.(paramsString, key) || paramsString

  return paramsString
}

/**
 * The group condition (`not_and(`, `not_or(`, `and(`, `or(`) that starts at the
 * given index. The keyword must be followed by `(`, so a value such as `or`
 * is not mistaken for a group
 */
function getGroupCondition(
  filterStr: string,
  idx: number,
): typeof GROUP_CONDITIONS[number] | undefined {
  return GROUP_CONDITIONS.find(condition => {
    return filterStr.startsWith(`${condition.toLowerCase()}(`, idx)
  })
}

/**
 * Parse a group segment from the filter string.
 */
function parseGroupSegment(
  filterStr: string,
  idx: number,
  results: IQueryBuilderRow[],
  parentPath = '',
): number {
  const condition = getGroupCondition(filterStr, idx) ?? AND_CONDITION
  const contentStartIdx = idx + condition.length + 1

  let openBrackets = 1
  let closeIdx = contentStartIdx

  // An unclosed group ends with the string and takes the rest as its content
  while (openBrackets !== 0 && closeIdx < filterStr.length) {
    closeIdx = skipBracket(filterStr, closeIdx)

    if (filterStr[closeIdx] === '(') {
      openBrackets++
    } else if (filterStr[closeIdx] === ')') {
      openBrackets--
    }

    closeIdx++
  }

  const contentEndIdx = openBrackets ? closeIdx : closeIdx - 1
  const groupContent = filterStr.slice(contentStartIdx, contentEndIdx)
  const depth = parentPath ? parentPath.split('.children.').length : 0

  if (depth >= MAX_GROUP_DEPTH) {
    return closeIdx
  }

  const path = generatePath(parentPath, results.length)
  const group: IQueryBuilderGroup = {
    id: generateUUID(),
    path,
    condition,
    children: [],
    isGroup: true,
  }

  // For a nested group, the recursion passes the parent's `children` as `results`
  results.push(group)

  parseFilterString(groupContent, group.children, path)

  return closeIdx
}

/**
 * Parse an item segment from the filter string.
 */
function parseItemSegment(
  filterStr: string,
  idx: number,
  results: IQueryBuilderRow[],
  parentPath = '',
): number {
  // Values (arrays included) sit in brackets, which may hold commas and
  // parentheses. Outside brackets, we need to be aware of the parentheses
  // depth to know when the segment ends
  let parenthesesDepth = 0
  let endIdx = -1

  for (let i = idx; i < filterStr.length; i++) {
    i = skipBracket(filterStr, i)

    if (filterStr[i] === '(') {
      parenthesesDepth++
    } else if (filterStr[i] === ')') {
      parenthesesDepth--
    } else if (filterStr[i] === ',' && parenthesesDepth === 0) {
      endIdx = i
      break
    }
  }

  const segment = endIdx === -1 ? filterStr.slice(idx) : filterStr.slice(idx, endIdx)

  const [
    field,
    comparator,
    value,
  ] = extractBracketContents(segment) as [ string, ComparatorEnum, string | undefined ]

  const col = columnsByFilterField[field] ?? columnsByField[field]
  const isComparator = Object.values(ComparatorEnum).includes(comparator)
  const isSelectorComparator = SELECTOR_COMPARATORS.includes(comparator)

  const nextIdx = endIdx === -1 ? filterStr.length : endIdx + 1

  // A hand-edited URL or a stale saved state must not break the table setup,
  // so a segment without a known comparator is skipped
  if (!isComparator) {
    return nextIdx
  }

  const path = generatePath(parentPath, results.length)

  // A selector comparator always holds a list, even when the URL has a single
  // value without parentheses
  let _value: string | string[] | undefined = value

  if (isSelectorComparator && !isNil(value)) {
    _value = value.startsWith('(') && value.endsWith(')')
      ? splitListValue(value.slice(1, -1))
      : [value]
  }

  const parsedValue = Array.isArray(_value)
    ? _value.map(val => parseValue(val, col?.dataType))
    : parseValue(value, col?.dataType)

  const item: IQueryBuilderItem = {
    id: generateUUID(),
    path,
    field: col?.field ?? field,
    filterField: col?.filterField ?? field,
    comparator: comparator as ComparatorEnum,
    value: parsedValue,
    dataType: col?.dataType,
  }

  results.push(item)

  return nextIdx
}

/**
 * Recursively parse the filter string into structured data.
 */
function parseFilterString(
  filterStr: string,
  results: IQueryBuilderRow[] = [],
  parentPath = '',
): IQueryBuilderRow[] {
  let idx = 0

  while (idx < filterStr.length) {
    if (getGroupCondition(filterStr, idx)) {
      idx = parseGroupSegment(filterStr, idx, results, parentPath)
      // If next character is not '(' or end of string, assume it's a new segment.
      if (
        idx < filterStr.length
        && filterStr[idx] !== ','
        && filterStr[idx] !== '('
      ) {
        idx = parseItemSegment(filterStr, idx, results, parentPath)
      }
    } else {
      idx = parseItemSegment(filterStr, idx, results, parentPath)
      // Handle the case when there's no comma between segments.
      if (idx < filterStr.length && filterStr[idx] !== ',') {
        idx--
      }
    }

    if (idx < filterStr.length && filterStr[idx] === ',') {
      idx++
    }
  }

  return results
}

/**
 * Parses the filter query parameter from URLSearchParams into structured data
 */
function extractFilterPartFromUrl(payload: {
  searchParams: URLSearchParams
  key?: string
  columns?: TableColumn<any>[]
  modifiers?: ITableProps['modifiers']

  /**
   * The function that will be called before the query string is parsed
   */
  modifyFnc?: (queryString: string, key: string) => string
}): IQueryBuilderRow[] {
  const {
    searchParams,
    key = 'filters',
    columns = [],
    modifiers,
    modifyFnc,
  } = payload ?? {}

  const { caseInsensitive } = modifiers ?? {}

  // We save the columns in a temporary variable
  columnsByField = columns.reduce((agg, col) => {
    const colField = caseInsensitive ? String(col.field).toLowerCase() : col.field
    agg[colField] = col

    return agg
  }, {} as Record<string, TableColumn<any>>)

  columnsByFilterField = columns.reduce((agg, col) => {
    const colField = caseInsensitive ? String(col.filterField).toLowerCase() : col.filterField

    if (!colField) {
      return agg
    }

    agg[colField] = col

    return agg
  }, {} as Record<string, TableColumn<any>>)

  const filterQuery = extractFilterFromSearchParams(
    searchParams,
    key,
    modifyFnc,
  )

  return filterQuery ? parseFilterString(filterQuery) : []
}

export function tableExtractFiltersFromUrl(payload: {
  searchParams: URLSearchParams
  columns?: TableColumn<any>[]
  modifiers?: ITableProps['modifiers']

  /**
   * The function that will be called before the query string is parsed
   */
  modifyFnc?: (queryString: string, key: string) => string
}) {
  // Column filters
  const filters = extractFilterPartFromUrl({
    ...payload,
    key: 'filters',
  })

  // Query builder
  const queryBuilder = extractFilterPartFromUrl({
    ...payload,
    key: 'qb',
  })

  return {
    queryBuilder,
    filters,
  }
}
