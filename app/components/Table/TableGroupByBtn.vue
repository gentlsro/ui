<script setup lang="ts">
// "Group by" and its menu, ported from gentl-solid's `TableGroupByButton` / `TableGroupByMenu`: the levels (open one
// to edit its grouping, order and direction; Alt+↑ / Alt+↓ reorders; remove), the columns to add a level from, the
// groupings of a column with the number of groups each makes of the loaded rows, and Expand all / Collapse all
import type { ITableGrouping, ITableGroupLevel, ITableGroupOrderBy } from './types/table-group.type'
import type { TableColumn } from './models/table-column.model'

// Functions
import {
  tableAddGroupLevel,
  tableGroupKeysOf,
  tableGroupLevelIndex,
  tableMoveGroupLevel,
  tableSuggestedBandWidths,
} from './functions/table-group-by-model'
import { tableDefaultGroupings, tableGroupingLabel, tableGroupings, tableIsGroupableColumn } from './functions/table-groupings'
import { tableColumnValue, tableResolveAggregate } from './functions/table-group-aggregate'
import { tableGroupValueKind } from './functions/table-group-value'
import { TABLE_GROUP_MAX_LEVELS } from './functions/table-group-levels'

// Store
import { useTableStore } from './stores/table.store'

type IView
  = | { page: 'levels' }
    | { page: 'columns' }
    | { page: 'level', field: string, by: string }
    | { page: 'draft', field: string }

const {
  groupBy,
  groupLevels,
  groupConfig,
  groupTimeZone,
  internalColumns,
  internalColumnsByField,
  rows,
  getGroupLevelNames,
  expandAllGroups,
  collapseAllGroups,
  classes,
} = useTableStore()

const { currentLocaleCode } = useLocale()

const view = ref<IView>({ page: 'levels' })
const draft = ref<ITableGroupLevel>()
const search = ref('')
const customWidth = ref('')

const maxLevels = computed(() => groupConfig.value?.maxLevels ?? TABLE_GROUP_MAX_LEVELS)
const isFull = computed(() => groupLevels.value.length >= maxLevels.value)

const groupableColumns = computed(() => {
  return internalColumns.value.filter(col => !col.hidden && tableIsGroupableColumn(col))
})

const shownColumns = computed(() => {
  const text = search.value.trim().toLocaleLowerCase(currentLocaleCode.value)

  return text
    ? groupableColumns.value.filter(col => col._label.toLocaleLowerCase(currentLocaleCode.value).includes(text))
    : groupableColumns.value
})

const translate = (key: string, params?: Record<string, unknown>) => $t(key, params ?? {})

function groupingName(grouping: ITableGrouping<any>) {
  return tableGroupingLabel(grouping, translate, currentLocaleCode.value)
}

// The column of the page shown (a level's or the draft's)
const pageColumn = computed<TableColumn | undefined>(() => {
  const current = view.value

  return current.page === 'level' || current.page === 'draft'
    ? internalColumnsByField.value[current.field]
    : undefined
})

// The level edited: the draft, or the level the page shows
const editedIndex = computed(() => {
  const current = view.value

  return current.page === 'level' ? tableGroupLevelIndex(groupLevels.value, current.field, current.by) : -1
})

const edited = computed<ITableGroupLevel | undefined>(() => {
  return view.value.page === 'draft' ? draft.value : groupLevels.value[editedIndex.value]
})

// The groupings of the page's column: its own, then the suggested band widths of a number column
const pageGroupings = computed<ITableGrouping<any>[]>(() => {
  const column = pageColumn.value

  if (!column) {
    return []
  }

  const groupings = tableDefaultGroupings(column)

  if (tableGroupValueKind(column) !== 'number') {
    return groupings
  }

  const widths = tableSuggestedBandWidths(rows.value.map(row => tableColumnValue(row, column.field)))

  return [...groupings, ...widths.map(width => tableGroupings.bands(width))]
})

// Server mode loads a slice of the rows: counting groups over it would mislead
function groupCount(grouping: ITableGrouping<any>) {
  const column = pageColumn.value

  if (!column || !rows.value.length || groupConfig.value?.mode === 'server') {
    return undefined
  }

  return tableGroupKeysOf(rows.value, { column, grouping, timeZone: groupTimeZone.value }).length
}

// The level number a pair is used at (1-based), other than the level edited
function usedAt(field: string, by: string) {
  const idx = tableGroupLevelIndex(groupLevels.value, field, by)

  return idx === -1 || idx === editedIndex.value ? undefined : idx + 1
}

// The aggregated columns a level can order its groups by
const aggregateColumns = computed(() => {
  return internalColumns.value.filter(col => !col.isHelperCol && !!col.aggregate && tableResolveAggregate(col.aggregate))
})

function orderByKey(orderBy: ITableGroupOrderBy | undefined) {
  if (!orderBy || orderBy === 'key') {
    return 'key'
  }

  return orderBy === 'count' ? 'count' : `field:${orderBy.field}`
}

// Changes
function setLevels(levels: ITableGroupLevel[]) {
  groupBy.value = levels
}

function updateEdited(patch: Partial<ITableGroupLevel>) {
  if (view.value.page === 'draft') {
    draft.value = { ...draft.value!, ...patch }

    return
  }

  const idx = editedIndex.value

  if (idx < 0) {
    return
  }

  const next = { ...groupLevels.value[idx]!, ...patch }
  setLevels(groupLevels.value.map((level, position) => position === idx ? next : level))
  view.value = { page: 'level', field: next.field, by: next.by ?? 'value' }
}

function pickGrouping(grouping: ITableGrouping<any>) {
  updateEdited({ by: grouping.id })
}

function applyCustomWidth() {
  const width = Number(customWidth.value.replace(',', '.'))

  if (Number.isFinite(width) && width > 0) {
    updateEdited({ by: `band:${width}` })
  }
}

function openColumn(column: TableColumn) {
  const groupings = tableDefaultGroupings(column)
  const first = groupings.find(grouping => !usedAt(column.field, grouping.id))

  if (!first) {
    return
  }

  // A column with a single grouping (and no bands to choose) is added at once
  if (groupings.length === 1 && tableGroupValueKind(column) !== 'number') {
    setLevels(tableAddGroupLevel(groupLevels.value, { field: column.field, by: first.id, direction: 'asc' }, maxLevels.value))
    view.value = { page: 'levels' }

    return
  }

  draft.value = { field: column.field, by: first.id, direction: 'asc' }
  customWidth.value = ''
  view.value = { page: 'draft', field: column.field }
}

function addDraft() {
  if (draft.value) {
    setLevels(tableAddGroupLevel(groupLevels.value, draft.value, maxLevels.value))
  }

  // The page goes first: its bindings read the draft until it is gone
  view.value = { page: 'levels' }
  draft.value = undefined
}

function openLevel(level: ITableGroupLevel) {
  customWidth.value = String(level.by ?? '').startsWith('band:') ? String(level.by).split(':')[1]! : ''
  view.value = { page: 'level', field: level.field, by: level.by ?? 'value' }
}

function removeLevel(idx: number) {
  setLevels(groupLevels.value.filter((_, position) => position !== idx))

  if (view.value.page === 'level') {
    view.value = { page: 'levels' }
  }
}

function handleLevelKeydown(ev: KeyboardEvent, idx: number) {
  if (!ev.altKey || (ev.key !== 'ArrowUp' && ev.key !== 'ArrowDown')) {
    return
  }

  ev.preventDefault()

  const target = ev.currentTarget as HTMLElement
  const key = target.dataset.level
  setLevels(tableMoveGroupLevel(groupLevels.value, idx, idx + (ev.key === 'ArrowUp' ? -1 : 1)))

  // The level is rendered again in its new place: give it the focus back there
  nextTick(() => {
    target.closest('[data-slot="group-by-levels"]')
      ?.querySelector<HTMLElement>(`[data-level="${CSS.escape(key ?? '')}"]`)
      ?.focus()
  })
}

function goBack() {
  view.value = groupLevels.value.length ? { page: 'levels' } : { page: 'columns' }
  draft.value = undefined
}

function handleBeforeShow() {
  search.value = ''
  // Each opening starts on the levels, or the columns while ungrouped
  view.value = groupLevels.value.length ? { page: 'levels' } : { page: 'columns' }
  draft.value = undefined
}

// The levels page with nothing left to show turns into the columns page
watch(() => groupLevels.value.length, count => {
  if (!count && view.value.page === 'levels') {
    view.value = { page: 'columns' }
  }
})

const title = computed(() => {
  const current = view.value

  if (current.page === 'level' || current.page === 'draft') {
    const level = current.page === 'level' ? editedIndex.value + 1 : groupLevels.value.length + 1

    return `${pageColumn.value?._label ?? current.field}: ${$t('table.groupLevel', { n: level })}`
  }

  return $t('table.groupBy')
})

// Styles
const optionClass = 'flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-hover disabled:cursor-default disabled:opacity-50 disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-ink focus-visible:outline-solid'
const tileClass = 'relative flex flex-col items-start gap-0.5 rounded-lg border border-line px-2 py-1.5 text-left text-xs hover:bg-hover aria-pressed:border-primary aria-pressed:bg-primary/8 disabled:cursor-default disabled:opacity-50 disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-ink focus-visible:outline-solid'
const segmentClass = 'rounded-md px-2 py-1 text-xs hover:bg-hover aria-pressed:bg-primary/12 aria-pressed:font-medium aria-pressed:text-primary-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-ink focus-visible:outline-solid'
const headerClass = 'px-2 pt-2 pb-1 text-xs font-medium text-subtle'
</script>

<template>
  <Menu
    placement="bottom-start"
    :offset="4"
    no-arrow
    dense
    no-uplift
    :max-height="480"
    class="w-88"
    @before-show="handleBeforeShow"
  >
    <template #trigger="{ props: triggerProps }">
      <Btn
        icon="i-lucide:list-tree"
        :aria-label="$t('table.groupBy')"
        size="sm"
        class="table-toolbar-btn px-2!"
        :class="[classes.toolbarBtn]"
        no-uppercase
        data-slot="group-by-button"
        v-bind="triggerProps"
        :data-active="groupLevels.length ? '' : undefined"
      >
        <div class="hidden items-center gap-1 @2xl:flex">
          <span class="text-xs">
            {{ $t('table.groupBy') }}
          </span>
        </div>
      </Btn>
    </template>

    <template #title>
      <div class="flex min-w-0 grow items-center gap-1">
        <Btn
          v-if="view.page === 'level' || view.page === 'draft' || (view.page === 'columns' && groupLevels.length)"
          size="xs"
          icon="i-lucide:arrow-left"
          :aria-label="$t('general.back')"
          data-slot="group-by-back"
          @click="goBack"
        />

        <span class="truncate text-sm font-medium">{{ title }}</span>
      </div>
    </template>

    <template #header-right>
      <Btn
        v-if="view.page === 'level'"
        size="xs"
        icon="i-lucide:trash-2"
        class="text-danger-ink!"
        :aria-label="$t('table.removeGroup', { n: editedIndex + 1, column: edited ? getGroupLevelNames(edited).full : '' })"
        data-slot="group-by-delete"
        @click="removeLevel(editedIndex)"
      />

      <Btn
        v-else-if="view.page === 'levels' && groupLevels.length"
        size="xs"
        no-uppercase
        :label="$t('table.clearGrouping')"
        data-slot="group-by-clear"
        @click="setLevels([])"
      />
    </template>

    <!-- Levels -->
    <div
      v-if="view.page === 'levels'"
      class="flex flex-col gap-1 py-1.5"
    >
      <ol
        data-slot="group-by-levels"
        class="flex list-none flex-col gap-0.5 ps-0"
      >
        <li
          v-for="(level, idx) in groupLevels"
          :key="`${level.field}:${level.by}`"
          class="flex items-center gap-1"
        >
          <span class="w-5 shrink-0 text-center text-xs text-subtle tabular-nums">{{ idx + 1 }}</span>

          <button
            type="button"
            data-slot="group-by-option"
            :data-level="`${level.field}:${level.by ?? 'value'}`"
            :class="optionClass"
            aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
            @click="openLevel(level)"
            @keydown="handleLevelKeydown($event, idx)"
          >
            <span
              class="size-3.5 shrink-0"
              :class="level.direction === 'asc' ? 'i-lucide:arrow-up' : 'i-lucide:arrow-down'"
              aria-hidden="true"
            />

            <span class="truncate">{{ getGroupLevelNames(level).full }}</span>
          </button>

          <Btn
            size="xs"
            icon="i-lucide:x"
            class="text-danger-ink!"
            :aria-label="$t('table.removeGroup', { n: idx + 1, column: getGroupLevelNames(level).full })"
            data-slot="group-by-remove"
            @click="removeLevel(idx)"
          />
        </li>
      </ol>

      <Btn
        size="sm"
        icon="i-lucide:plus"
        no-uppercase
        class="mx-1 self-start"
        :label="$t('table.addGroupLevel')"
        :disabled="isFull"
        data-slot="group-by-add"
        @click="view = { page: 'columns' }"
      />

      <p
        v-if="isFull"
        class="px-2 text-xs text-muted"
      >
        {{ $t('table.groupLevelsFull', { n: maxLevels }) }}
      </p>

      <div class="mt-1 flex gap-1 border-t border-line-soft px-1 pt-1">
        <Btn
          size="xs"
          icon="i-lucide:chevrons-up-down"
          no-uppercase
          :label="$t('table.expandAllGroups')"
          data-slot="group-by-expand-all"
          @click="expandAllGroups()"
        />

        <Btn
          size="xs"
          icon="i-lucide:chevrons-down-up"
          no-uppercase
          :label="$t('table.collapseAllGroups')"
          data-slot="group-by-collapse-all"
          @click="collapseAllGroups()"
        />
      </div>
    </div>

    <!-- Columns: only the list scrolls, the search stays above it -->
    <div
      v-else-if="view.page === 'columns'"
      class="flex min-h-0 flex-col gap-1 pt-1.5"
    >
      <input
        v-model="search"
        type="search"
        data-slot="group-by-search"
        class="mx-1 h-8 shrink-0 rounded-lg border border-line bg-surface px-2 text-sm"
        :aria-label="$t('table.searchColumns')"
        :placeholder="$t('table.searchColumns')"
      >

      <ul
        data-slot="group-by-columns"
        class="flex min-h-0 list-none flex-col gap-0.5 overflow-y-auto ps-0 pb-1.5"
      >
        <li
          v-for="column in shownColumns"
          :key="column.field"
        >
          <button
            type="button"
            data-slot="group-by-option"
            :class="optionClass"
            :disabled="isFull || tableDefaultGroupings(column).every(grouping => usedAt(column.field, grouping.id))"
            @click="openColumn(column)"
          >
            <span class="truncate">{{ column._label }}</span>

            <span
              v-if="tableDefaultGroupings(column).length > 1 || tableGroupValueKind(column) === 'number'"
              class="ml-auto i-lucide:chevron-right size-3.5 shrink-0 text-faint"
              aria-hidden="true"
            />
          </button>
        </li>
      </ul>
    </div>

    <!-- A level (or the level to add): grouping, order, direction -->
    <div
      v-else-if="edited && pageColumn"
      class="flex flex-col gap-1 pb-2.5"
    >
      <div :class="headerClass">
        {{ $t('table.groupGranularity') }}
      </div>

      <div
        class="grid grid-cols-2 gap-1 px-1"
        data-slot="group-by-groupings"
      >
        <button
          v-for="grouping in pageGroupings"
          :key="grouping.id"
          type="button"
          data-slot="group-by-option"
          :class="tileClass"
          :aria-pressed="(edited?.by ?? 'value') === grouping.id"
          :disabled="!!usedAt(pageColumn?.field ?? '', grouping.id)"
          @click="pickGrouping(grouping)"
          @keydown.enter.prevent="view.page === 'draft' ? (pickGrouping(grouping), addDraft()) : pickGrouping(grouping)"
        >
          <span class="font-medium">{{ groupingName(grouping) }}</span>

          <span
            v-if="usedAt(pageColumn?.field ?? '', grouping.id)"
            class="text-subtle"
          >
            {{ $t('table.groupLevel', { n: usedAt(pageColumn?.field ?? '', grouping.id) }) }}
          </span>

          <span
            v-else-if="groupCount(grouping) !== undefined"
            class="text-subtle"
          >
            {{ $t('table.groupCount', { n: groupCount(grouping) }) }}
          </span>
        </button>
      </div>

      <label
        v-if="pageColumn && tableGroupValueKind(pageColumn) === 'number'"
        class="flex items-center gap-2 px-2 pt-1 text-xs"
      >
        <span class="text-subtle">{{ $t('table.groupCustomWidth') }}</span>

        <input
          v-model="customWidth"
          inputmode="decimal"
          data-slot="group-by-width"
          class="h-7 w-24 rounded-md border border-line bg-surface px-2 text-sm"
          @input="view.page === 'draft' && applyCustomWidth()"
          @change="applyCustomWidth"
          @keydown.enter.prevent="applyCustomWidth"
        >
      </label>

      <div class="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1 px-2 pt-2">
        <span class="text-xs text-subtle">{{ $t('table.groupOrderBy') }}</span>

        <div
          role="group"
          :aria-label="$t('table.groupOrderBy')"
          class="flex flex-wrap gap-0.5"
        >
          <button
            type="button"
            :class="segmentClass"
            :aria-pressed="orderByKey(edited?.orderBy) === 'key'"
            @click="updateEdited({ orderBy: 'key' })"
          >
            {{ $t('table.groupOrderByKey') }}
          </button>

          <button
            type="button"
            :class="segmentClass"
            :aria-pressed="orderByKey(edited?.orderBy) === 'count'"
            @click="updateEdited({ orderBy: 'count' })"
          >
            {{ $t('table.groupOrderByCount') }}
          </button>

          <button
            v-for="column in aggregateColumns"
            :key="column.field"
            type="button"
            :class="segmentClass"
            :aria-pressed="orderByKey(edited?.orderBy) === `field:${column.field}`"
            @click="updateEdited({ orderBy: { field: column.field } })"
          >
            {{ column._label }}
          </button>
        </div>

        <span class="text-xs text-subtle">{{ $t('table.groupDirection') }}</span>

        <div
          role="group"
          :aria-label="$t('table.groupDirection')"
          class="flex gap-0.5"
        >
          <button
            type="button"
            :class="segmentClass"
            :aria-pressed="(edited?.direction ?? 'asc') === 'asc'"
            @click="updateEdited({ direction: 'asc' })"
          >
            {{ $t('table.groupAscending') }}
          </button>

          <button
            type="button"
            :class="segmentClass"
            :aria-pressed="edited?.direction === 'desc'"
            @click="updateEdited({ direction: 'desc' })"
          >
            {{ $t('table.groupDescending') }}
          </button>
        </div>
      </div>

      <Btn
        v-if="view.page === 'draft'"
        size="sm"
        icon="i-lucide:plus"
        no-uppercase
        no-dim
        class="mx-2 mt-2 self-start bg-primary text-on-primary"
        :label="$t('table.addGroupLevel')"
        data-slot="group-by-confirm"
        @click="addDraft"
      />
    </div>
  </Menu>
</template>
