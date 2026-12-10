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
const TOKEN_END_RE = /(?<!\])(?:\]\])*\](?!\])/g

// Temporary variables
let columnsByField: Record<string, TableColumn<any>> = {}
let columnsByFilterField: Record<string, TableColumn<any>> = {}

/**
 * Will generate the appropriate path for the current row
 * The result will look like this: `0.children.1.children.2`
 */
function generatePath(parentPath: string, idx: number): string {
  return parentPath ? `${parentPath}.children.${idx}` : `${idx}`
}

/**
 * A token ends at its first `]` that is not doubled ~ a `]` inside a value is written as `]]`.
 * A comma or a parenthesis inside a token is a part of it
 */
function getBracketEndIdx(input: string, idx: number): number {
  TOKEN_END_RE.lastIndex = idx

  return TOKEN_END_RE.test(input) ? TOKEN_END_RE.lastIndex - 1 : input.length
}

function extractBracketContents(input: string): string[] {
  const results: string[] = []
  let startIdx = input.indexOf('[')

  while (startIdx !== -1) {
    const endIdx = getBracketEndIdx(input, startIdx)
    const content = input.slice(startIdx + 1, endIdx)

    if (content) {
      results.push(content.replaceAll(']]', ']'))
    }

    startIdx = input.indexOf('[', endIdx + 1)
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
 * given index. The `NOT_` ones are checked first, as `not_and` ends with `and`
 */
function getGroupCondition(
  filterStr: string,
  idx: number,
): IQueryBuilderGroup['condition'] | undefined {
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
    if (filterStr[closeIdx] === '[') {
      closeIdx = getBracketEndIdx(filterStr, closeIdx)
    } else if (filterStr[closeIdx] === '(') {
      openBrackets++
    } else if (filterStr[closeIdx] === ')') {
      openBrackets--
    }

    closeIdx++
  }

  const contentEndIdx = openBrackets ? closeIdx : closeIdx - 1
  const groupContent = filterStr.slice(contentStartIdx, contentEndIdx)
  const path = generatePath(parentPath, results.length)
  const group: IQueryBuilderGroup = {
    id: generateUUID(),
    path,
    condition,
    children: [],
    isGroup: true,
  }

  // We insert the group into the parent group if there is any parent
  if (parentPath) {
    const segments = path.split('.')
    const lastSegment = segments.pop()
    const parentGroup: any = get(results, segments.join('.'))

    if (lastSegment === 'children') {
      parentGroup.children.push(group)
    } else {
      results.push(group)
    }
  }

  // Otherwise, we insert the group into the results
  else {
    results.push(group)
  }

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
  // Arrays are inserted into parentheses, therefore, we need to be aware
  // of the parentheses depth to know when the segment ends
  let parenthesesDepth = 0
  let endIdx = -1

  for (let i = idx; i < filterStr.length; i++) {
    if (filterStr[i] === '[') {
      i = getBracketEndIdx(filterStr, i)
    } else if (filterStr[i] === '(') {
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

  // A segment without a known comparator (a hand-edited URL, a stale saved
  // layout) is skipped, so the filters around it still apply
  if (!isComparator) {
    return nextIdx
  }

  const path = generatePath(parentPath, results.length)

  const _value
    = value?.startsWith('(') && value?.endsWith(')') && isSelectorComparator
      ? value.slice(1, -1).split(/(?<!\\),/).map(val => val.replaceAll('\\,', ','))
      : value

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

  if (!filterQuery) {
    return []
  }

  // A string that can't be read is ignored, so the table still loads
  try {
    return parseFilterString(filterQuery)
  } catch (error) {
    console.warn(`[UI] Table: \`${key}\` "${filterQuery}" could not be read and was ignored`, error)

    return []
  }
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
