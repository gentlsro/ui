<script setup lang="ts" vapor>
// The comparator icons (from gentl-solid): maths signs where there is one (=, >, ≥, ∈, ∅, ≈); the text matches draw
// the matched part against the text's brackets; a "not" comparator is its sign struck through, as ≠
type IProps = {
  comparator: string
}

const props = defineProps<IProps>()

const NOT = 'M18 4 6 20'
const BRACKETS = 'M7 4H4v16h3M17 4h3v16h-3'
const EQUALS = 'M5 9h14M5 15h14'
const IN = 'M18 5h-5a7 7 0 0 0 0 14h5M6 12h12'
const LIKE = 'M5 10c2.3-2 4.7-2 7 0s4.7 2 7 0M5 16c2.3-2 4.7-2 7 0s4.7 2 7 0'
const CONTAINS = `${BRACKETS}M10 12h4`
const STARTS_WITH = 'M8 4H5v16h3M9 12h6M19 12h1'
const ENDS_WITH = 'M16 4h3v16h-3M9 12h6M4 12h1'
const CIRCLE = 'M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0'

const PATHS: Record<string, string> = {
  'eq': EQUALS,
  'not.eq': EQUALS + NOT,
  'is': EQUALS,
  'is.not': EQUALS + NOT,
  'in': IN,
  'not.in': IN + NOT,
  'in.every': 'M3 17l2 2 4-4M3 7l2 2 4-4M13 6h8M13 12h8M13 18h8',
  'in.none': 'M11 12H3M16 6H3M16 18H3m16-8-4 4m0-4 4 4',
  'like': LIKE,
  'not.like': LIKE + NOT,
  'cs': CONTAINS,
  'not.cs': CONTAINS + NOT,
  'stw': STARTS_WITH,
  'not.stw': STARTS_WITH + NOT,
  'enw': ENDS_WITH,
  'not.enw': ENDS_WITH + NOT,
  'gt': 'm7 6 10 6-10 6',
  'gte': 'm7 4 10 5-10 5M7 19h10',
  'lt': 'm17 6-10 6 10 6',
  'lte': 'm17 4-10 5 10 5M7 19h10',
  'is.$empty': CIRCLE + NOT,
  'is.not.$empty': CIRCLE,
}

// (an app's own comparator has no icon)
const path = computed(() => PATHS[props.comparator])
</script>

<template>
  <svg
    v-if="path"
    viewBox="0 0 24 24"
    data-slot="comparator-icon"
    class="size-4 shrink-0 text-subtle"
    aria-hidden="true"
  >
    <path
      fill="none"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-linejoin="round"
      stroke-width="2"
      :d="path"
    />
    <circle
      v-if="comparator === 'is.not.$empty'"
      cx="12"
      cy="12"
      r="3"
      fill="currentColor"
    />
  </svg>
</template>
