<script setup lang="ts">
// Types
import type { ITableProps } from './types/table-props.type'
import type { TableFeature } from './types/table-feature.type'

// Store
import { useTableStore } from './stores/table.store'

// Functions
import { tableSetColumnSort } from './functions/table-set-column-sort'

type IProps = Pick<ITableProps, 'features'>

const props = defineProps<IProps>()

// Store
const {
  internalColumns,
  selection,
  selectionConfig,
  isCardView,
  isGrouped,
  classes,
} = useTableStore()

// Layout
const selectionBtnEl = useTemplateRef('selectionBtnEl')
const featuresEnabledByName = computed<Record<TableFeature, boolean>>(() => {
  return props.features?.reduce((agg, feature) => {
    agg[feature] = true

    return agg
  }, {} as Record<TableFeature, boolean>) ?? {} as Record<TableFeature, boolean>
})

const selectionCount = computed(() => {
  return Array.isArray(selection.value)
    ? selection.value.length
    : (selection.value ? 1 : 0)
})

// Sorting
const tableSorting = computed(() => {
  return internalColumns.value
    .filter(col => col.sort)
    .map(col => ({
      label: col._label,
      field: col.field,
      direction: col.sort,
      sortOrder: col.sortOrder,
    }))
    .toSorted((a, b) => (a!.sortOrder || 0) - (b!.sortOrder || 0))
})

function handleRemoveSort(field: string) {
  const column = internalColumns.value.find(col => col.field === field)

  if (column) {
    tableSetColumnSort(internalColumns.value, column)
  }
}
</script>

<template>
  <div
    data-slot="toolbar"
    class="table-toolbar"
    :class="classes.toolbar"
  >
    <slot name="prepend" />

    <div
      data-slot="toolbar-main"
      :class="classes.toolbarMain"
    >
      <!-- Selection -->
      <slot
        name="selection"
        :selection
      >
        <Btn
          v-if="selectionConfig?.enabled"
          ref="selectionBtnEl"
          size="sm"
          icon="i-lucide:list-checks"
          class="table-toolbar-btn"
          :class="classes.toolbarBtn"
          no-uppercase
          :label="`${$t('general.selected')}: ${selectionCount}`"
          :ui="{ labelClass: ({ defaults }) => `${defaults.all} hidden md:flex` }"
        >
          <div
            v-if="$slots['selection-menu']"
            class="i-lucide:chevron-down size-3.5 shrink-0 opacity-60"
          />

          <slot
            name="selection-menu"
            :selection
            :target="selectionBtnEl"
            :reference-target="selectionBtnEl"
          />
        </Btn>
      </slot>

      <!-- Sorting -->
      <slot name="sorting">
        <HorizontalScroller
          v-if="featuresEnabledByName.sorting && tableSorting.length"
          :ui="{ contentClass: ({ defaults }) => `${defaults.all} items-center gap-1 py-1.5 pr-2` }"
          class="grow"
        >
          <span
            data-slot="sorting-label"
            :class="classes.sortingLabel"
          >
            {{ $t('general.sorting.self') }}
          </span>

          <div
            data-slot="sorting"
            :class="classes.sorting"
            data-cy="sort-active-fields"
          >
            <!-- Removable like tags: hover shows the remove badge, click removes the sort -->
            <button
              v-for="sort in tableSorting"
              :key="sort.field"
              type="button"
              data-slot="sorting-chip"
              :class="classes.sortingChip"
              :title="$t('general.remove')"
              data-cy="remove-sorting"
              @click="handleRemoveSort(sort.field)"
            >
              <span
                class="size-3.5 shrink-0"
                :class="sort.direction === 'asc' ? 'i-lucide:arrow-up' : 'i-lucide:arrow-down'"
              />

              <span class="max-w-40 truncate">
                {{ sort.label }}
              </span>

              <span
                data-slot="sorting-remove"
                :class="classes.sortingRemove"
              >
                <span class="i-lucide:x size-3" />
              </span>
            </button>
          </div>
        </HorizontalScroller>
      </slot>

      <!-- Grouping -->
      <slot name="grouping">
        <div
          v-if="featuresEnabledByName.grouping"
          class="flex shrink-0 items-center gap-1 py-1.5"
        >
          <LazyTableGroupByBtn />

          <LazyTableGroupingChips v-if="isGrouped" />
        </div>
      </slot>
    </div>

    <div
      data-slot="toolbar-actions"
      :class="classes.toolbarActions"
    >
      <!-- Auto-fit -->
      <slot
        v-if="!isCardView"
        name="autofit"
      >
        <LazyTableAutofitBtn
          v-if="featuresEnabledByName.autofit"
          class="order-10"
        />
      </slot>

      <!-- Columns -->
      <slot name="columns">
        <LazyTableColumnSelectionBtn
          v-if="featuresEnabledByName.columnSelection"
          class="order-20"
        />
      </slot>

      <!-- Layout -->
      <slot name="layout">
        <LazyTableLayoutSelector
          v-if="featuresEnabledByName.layouts"
          class="order-30"
        />
      </slot>

      <slot name="append" />
    </div>
  </div>
</template>
