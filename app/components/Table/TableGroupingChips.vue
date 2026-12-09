<script setup lang="ts" vapor>
// The toolbar's grouping, ported from gentl-solid's `TableGroupingChips`: one chip per level, outermost first, joined
// by a chevron. A press removes that level (the later ones move up); Alt+← / Alt+→ on a chip moves its level
import type { ITableGroupLevel } from './types/table-group.type'

// Functions
import { tableMoveGroupLevel } from './functions/table-group-by-model'

// Store
import { useTableStore } from './stores/table.store'

const {
  groupBy,
  groupLevels,
  getGroupLevelNames,
  tableEl,
  classes,
} = useTableStore()

const rootEl = useTemplateRef<HTMLDivElement>('rootEl')

function levelKey(level: Pick<ITableGroupLevel, 'field' | 'by'>) {
  return `${level.field}:${level.by ?? 'value'}`
}

/**
 * After a chip's level goes, the focus moves to the chip now in its place, else the one before, else (no chip left)
 * to the table's grid: never to the page
 */
function focusAfterRemove(at: number) {
  requestAnimationFrame(() => {
    const chips = rootEl.value?.isConnected
      ? Array.from(rootEl.value.querySelectorAll<HTMLElement>('[data-level]'))
      : []

    const target = chips[Math.min(at, chips.length - 1)]
      ?? tableEl.value?.querySelector<HTMLElement>('[data-slot="group-by-button"]')

    target?.focus()
  })
}

function removeLevel(at: number) {
  groupBy.value = groupLevels.value.filter((_, idx) => idx !== at)
  focusAfterRemove(at)
}

function handleKeydown(ev: KeyboardEvent, idx: number) {
  if (!ev.altKey || (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight')) {
    return
  }

  // Taken at either end too: Alt+← is the browser's Back
  ev.preventDefault()

  const key = levelKey(groupLevels.value[idx]!)
  groupBy.value = tableMoveGroupLevel(groupLevels.value, idx, idx + (ev.key === 'ArrowLeft' ? -1 : 1))

  // The chip is rendered again in its new place: give it the focus back there
  requestAnimationFrame(() => {
    rootEl.value?.querySelector<HTMLElement>(`[data-level="${CSS.escape(key)}"]`)?.focus()
  })
}
</script>

<template>
  <div
    v-if="groupLevels.length"
    ref="rootEl"
    role="group"
    :aria-label="$t('table.grouping')"
    data-slot="grouping"
    :class="classes.grouping"
  >
    <template
      v-for="(level, idx) in groupLevels"
      :key="levelKey(level)"
    >
      <span
        v-if="idx > 0"
        data-slot="grouping-separator"
        :class="classes.groupingSeparator"
        aria-hidden="true"
      >
        <span class="i-lucide:chevron-right size-3" />
      </span>

      <button
        type="button"
        data-slot="grouping-chip"
        :class="classes.sortingChip"
        :data-level="levelKey(level)"
        :aria-label="$t('table.removeGroup', { n: idx + 1, column: getGroupLevelNames(level).full })"
        aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight"
        @click="removeLevel(idx)"
        @keydown="handleKeydown($event, idx)"
      >
        <span
          class="size-3.5 shrink-0"
          :class="level.direction === 'asc' ? 'i-lucide:arrow-up' : 'i-lucide:arrow-down'"
        />

        <span class="max-w-40 truncate">
          {{ getGroupLevelNames(level).name }}
        </span>

        <span
          v-if="getGroupLevelNames(level).by"
          class="font-normal"
        >
          · {{ getGroupLevelNames(level).by }}
        </span>

        <span
          data-slot="grouping-remove"
          :class="classes.sortingRemove"
        >
          <span class="i-lucide:x size-3" />
        </span>
      </button>
    </template>
  </div>
</template>
