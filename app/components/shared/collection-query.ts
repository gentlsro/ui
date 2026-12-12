import type { FuseResult } from 'fuse.js'

type Search = ReturnType<typeof useSearching>
type Source<T extends IItem> = {
  rowsRef: MaybeRefOrGetter<T[]>
  fuseOptions: IFuseOptions
  fuseSearchToken?: "'" | '=' | '!' | '^' | '!^' | '$' | '!$'
  normalizeFnc?: (text: string) => string
}
type Query<T extends IItem> = (text: string, extra?: { hasExactMatch?: boolean }) => FuseResult<T>[]

// The published Utilities revision still has only the one-shot API.
export function createCollectionQuery<T extends IItem>(
  searching: Search & { createSearchIndex?: (source: Source<T>) => { query: Query<T> } },
  source: Source<T>,
): Query<T> {
  return searching.createSearchIndex?.(source).query
    ?? ((text, extra) => searching.searchDataSync({ ...source, searchRef: text, _extra: extra }))
}
