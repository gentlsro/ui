import type { FuseResultMatch } from 'fuse.js'

/** Fuse offsets refer to normalized text. Keep the original label, including accents and punctuation. */
export function getListLabelParts(
  label: string,
  matches: readonly FuseResultMatch[],
  normalize: (value: string) => string,
) {
  const starts: number[] = []
  const ends: number[] = []
  let normalized = ''

  // A base letter and its combining marks stay together. One letter may become several
  // characters after transliteration, while punctuation can disappear entirely.
  for (const { 0: letter, index } of label.matchAll(/\P{M}\p{M}*|\p{M}+/gu)) {
    const value = letter === ',' ? '' : normalize(letter)
    normalized += value
    for (let i = 0; i < value.length; i++) {
      starts.push(index)
      ends.push(index + letter.length)
    }
  }

  // A match on a different field or a context-dependent custom normalization may
  // have no corresponding offsets in the label. Leave it intact in that case.
  const match = matches.find(candidate => candidate.value === normalized)
  if (!match?.indices.length) {
    return
  }

  const parts: Array<{ text: string, matched: boolean }> = []
  let cursor = 0
  for (const [first, last] of match.indices) {
    const start = starts[first]
    const end = ends[last]
    if (isNil(start) || isNil(end) || end <= cursor) {
      continue
    }

    if (start > cursor) {
      parts.push({ text: label.slice(cursor, start), matched: false })
    }
    parts.push({ text: label.slice(Math.max(start, cursor), end), matched: true })
    cursor = end
  }

  if (cursor < label.length) {
    parts.push({ text: label.slice(cursor), matched: false })
  }

  return parts
}
