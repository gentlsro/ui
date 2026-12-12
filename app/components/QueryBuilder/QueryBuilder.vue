<script setup lang="ts">
// Types
import type { IQueryBuilderProps } from './types/query-builder-props.type'
import type { IQueryBuilderEmits } from './types/query-builder-emits.type'

// Functions
import { useQueryBuilderDragAndDrop } from './functions/useQueryBuilderDragAndDrop'
import { useQueryBuilderColumnFilters } from './functions/useQueryBuilderColumnFilters'

// Theme
import { queryBuilderTheme } from './query-builder.theme'

// Store
import { QUERY_BUILDER_ID_KEY, useQueryBuilderStore } from './query-builder.store'
import { queryBuilderInitializeItems } from './functions/query-builder-initialize-items'

const props = withDefaults(defineProps<IQueryBuilderProps>(), {
  ...getComponentProps('queryBuilder'),
})

const emits = defineEmits<IQueryBuilderEmits>()

// Init
const uuid = generateUUID()
provideLocal(QUERY_BUILDER_ID_KEY, uuid)

// Store
const {
  queryBuilderEl,
  breakpoint,
  isSmallerScreen,
  draggedItem,
  collapsedById,
  columns: storeColumns,
  items: storeItems,
  getFilterComponentFnc: storeGetFilterComponentFnc,
  classes,
} = useQueryBuilderStore({ queryBuilderProps: props })

// Utils
useQueryBuilderDragAndDrop()

// The drop indicator's arrow points to its row, above or below
const dropIndicatorIconClass = computed(() => {
  const placement = draggedItem.value?.dropDirection === 'below' ? 'below' : 'above'

  return queryBuilderTheme({ placement }).dropIndicatorIcon({ class: props.ui?.dropIndicatorIcon })
})

// Layout
const level = 0
const items = defineModel<IQueryBuilderRow[]>('items', { required: true })

function clearFilter() {
  storeItems.value = [
    {
      id: generateUUID(),
      isGroup: true,
      children: [],
      condition: 'AND',
      path: '0',
    },
  ]
}

// Column filters
const {
  columnFilters,
  hasColumnFilters,
  removeColumnFilter,
  getModifiedColumnFilters,
  getModifiedColumnFilter,
} = useQueryBuilderColumnFilters(props, emits)

// Init
const columns = toRef(props, 'columns')

syncRef(items, storeItems, { direction: 'both', deep: true })
syncRefs(columns, storeColumns)
syncRefs(toRef(props, 'getFilterComponent'), storeGetFilterComponentFnc)

// Lifecycle
// When no items are provided, initialize the items with a group
// NOTE: Synchronous, so the server HTML renders the root group too
if (!props.items.length && !props.noInitialization) {
  storeItems.value = queryBuilderInitializeItems()
}

function updateQueryBuilderLayout(width: number) {
  isSmallerScreen.value = width < breakpoint.value
}

const layoutTask = useRafTask(updateQueryBuilderLayout)

onMounted(() => {
  if (queryBuilderEl.value) {
    updateQueryBuilderLayout(queryBuilderEl.value.clientWidth)
  }
})

watch(breakpoint, () => {
  if (queryBuilderEl.value) {
    updateQueryBuilderLayout(queryBuilderEl.value.clientWidth)
  }
})

useResizeObserver(queryBuilderEl, entries => {
  const { contentRect } = entries?.[0] ?? {}

  if (contentRect) {
    layoutTask.schedule(contentRect.width)
  }
})

function expandAll() {
  collapsedById.value = {}
}

defineExpose({
  expandAll,
  clearFilter,
  getModifiedColumnFilters,
  getModifiedColumnFilter,
})
</script>

<template>
  <div
    ref="queryBuilderEl"
    data-slot="query-builder"
    class="query-builder"
    :class="classes.base"
    :data-compact="isSmallerScreen || undefined"
  >
    <template v-if="showColumnFilters && hasColumnFilters">
      <!-- Column filters -->
      <div
        data-slot="column-filters-title"
        :class="classes.columnFiltersTitle"
      >
        {{ $t('table.columnFilters') }}
      </div>

      <QueryBuilderRow
        v-for="item in columnFilters"
        :key="item.id"
        :item
        :level
        :editable
        no-add
        no-condition-change
        :remove-fnc="removeColumnFilter"
      />

      <Separator :ui="{ base: classes.separator }" />
    </template>

    <QueryBuilderRow
      v-for="item in storeItems"
      :key="item.id"
      :item
      :level
      :editable
    />

    <!-- Render outside the scroll viewport so the root marker's arrow is not clipped. -->
    <Teleport to="body">
      <div
        v-if="draggedItem?.dropIndicatorPos"
        data-slot="drop-indicator"
        data-query-builder-drop-indicator
        :class="classes.dropIndicator"
        :style="{
          left: `${draggedItem.dropIndicatorPos.x ?? 0}px`,
          top: `${draggedItem.dropIndicatorPos.y ?? 0}px`,
          width: `${draggedItem.dropIndicatorPos.width ?? 0}px`,
        }"
      >
        <div
          data-slot="drop-indicator-icon"
          :class="dropIndicatorIconClass"
        >
          <div :class="classes.dropIndicatorArrow" />
        </div>
      </div>
    </Teleport>
  </div>
</template>
