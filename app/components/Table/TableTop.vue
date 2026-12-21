<script setup lang="ts">
// Types
import type { ITableProps } from './types/table-props.type'
import type { TableFeature } from './types/table-feature.type'
import type { IQueryBuilderRow } from '../QueryBuilder/types/query-builder-row-props.type'

// Store
import { useTableStore } from './stores/table.store'

type IProps = Pick<ITableProps, 'queryBuilder' | 'queryBuilderProps' | 'search' | 'features' | 'quickFilters'>
  & { forceVisibility?: boolean }

const props = defineProps<IProps>()

// Store
const { classes, internalColumnsByField } = useTableStore()

const quickColumns = computed(() => {
  return [...new Set(props.quickFilters)].flatMap(field => {
    const column = internalColumnsByField.value[field]

    return column?.filterable && !column.nonInteractive && !column.isHelperCol ? [column] : []
  })
})

// Layout
const search = defineModel<string>('search', { default: '' })
const queryBuilder = defineModel<IQueryBuilderRow[]>('queryBuilder', { default: () => [] })

const featuresEnabledByName = computed<Record<TableFeature, boolean>>(() => {
  return props.features?.reduce((agg, feature) => {
    agg[feature] = true

    return agg
  }, {} as Record<TableFeature, boolean>) ?? {} as Record<TableFeature, boolean>
})

const isTableTopVisible = computed(() => {
  return props.forceVisibility
    || quickColumns.value.length > 0
    || featuresEnabledByName.value.queryBuilderDialog
    || featuresEnabledByName.value.queryBuilder
    || featuresEnabledByName.value.filterChips
    || featuresEnabledByName.value.search
    || featuresEnabledByName.value.export
})
</script>

<template>
  <div
    v-if="isTableTopVisible"
    data-slot="top"
    class="table-top"
    :class="classes.top"
  >
    <!-- Left -->
    <div
      data-slot="top-left"
      class="table-top__left"
      :class="classes.topLeft"
    >
      <slot name="left">
        <!-- Query builder dialog -->
        <TableQueryBuilderBtn
          v-if="featuresEnabledByName.queryBuilderDialog"
          v-model:query-builder="queryBuilder"
          :query-builder-props
        />
      </slot>
    </div>

    <!-- Center -->
    <div
      data-slot="top-center"
      class="table-top__center"
      :class="classes.topCenter"
    >
      <slot name="search">
        <TableSearch
          v-if="featuresEnabledByName.search"
          :search
          @update:search="search = $event ?? ''"
        />
      </slot>

      <div
        v-for="column in quickColumns"
        :key="column.field"
        class="relative flex max-w-full items-center"
      >
        <TableHeaderFilterBtn
          :column
          quick
        />
        <Btn
          v-if="column.filterDbQuery.some(item => !item.nonInteractive)"
          data-slot="quick-clear"
          size="xs"
          icon="i-lucide:x"
          :aria-label="$t('table.clearColumn', { column: column._label })"
          :ui="{ base: classes.quickClear }"
          @click="column.clearFilters()"
        />
      </div>

      <slot name="query-builder">
        <!-- A narrow table edits its conditions in the query builder dialog, when it has one -->
        <TableQueryBuilder
          v-if="featuresEnabledByName.queryBuilder"
          v-model:query-builder="queryBuilder"
          :query-builder-props
          :class="{ 'table-top__query-builder--dialog': featuresEnabledByName.queryBuilderDialog }"
        />
      </slot>

      <slot name="chips">
        <TableFilterChips v-if="featuresEnabledByName.filterChips" />
      </slot>
    </div>

    <!-- Right -->
    <!-- Remove filters -->
    <TableTopRemoveFiltersBtn
      data-slot="top-remove-filters"
      class="table-top__remove-filters"
      :class="classes.topRemoveFilters"
      :features-enabled-by-name
    />

    <!-- Export data -->
    <div
      v-if="$slots.export || featuresEnabledByName.export"
      data-slot="top-export"
      class="table-top__export"
      :class="classes.topExport"
    >
      <slot name="export">
        <TableExportBtn />
      </slot>
    </div>

    <!-- At the end of the row, after the export (e.g. a create button) -->
    <div
      v-if="$slots.append"
      data-slot="top-append"
      class="table-top__append"
      :class="classes.topAppend"
    >
      <slot name="append" />
    </div>

    <slot />
  </div>
</template>

<style scoped>
/* The table is the container (`@container`), as for the toolbar's `@…:` classes */
@container (width < 32rem) {
  .table-top__query-builder--dialog {
    display: none !important;
  }
}
</style>
