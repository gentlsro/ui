<script setup lang="ts">
// Types
import type { ITableProps } from './types/table-props.type'
import type { IQueryBuilderItem } from '../QueryBuilder/types/query-builder-item-props.type'

// Store
import { provideQueryValidation } from '../QueryBuilder/functions/query-builder-validation'
import { useTableStore } from './stores/table.store'

type IProps = Pick<ITableProps, 'queryBuilder' | 'queryBuilderProps'>

const props = defineProps<IProps>()

// Store
const {
  internalColumnsByField,
  nonHelperColumns,
  getFilterComponent,
} = useTableStore()

// Layout
const queryBuilderEl = useTemplateRef('queryBuilderEl')

const nonHelperFilterableColumns = computed(() => {
  return nonHelperColumns.value.filter(col => col.filterable)
})

const {
  model: queryBuilder,
  syncFromParent,
  syncToParent,
} = useRefReset(() => props.queryBuilder ?? [])

const queryBuilderHasChildren = computed(() => {
  return queryBuilder.value?.some(item => {
    return 'children' in item && item.children?.length
  })
})

async function handleSubmit() {
  const { isValid } = validation.validate()

  if (!isValid) {
    queryBuilderEl.value?.expandAll()

    return
  }

  // Sync the column filters
  const modifiedColumnFilters = queryBuilderEl.value
    ?.getModifiedColumnFilters() as Array<{ field: string, filters: IQueryBuilderItem[] }>

  modifiedColumnFilters?.forEach(col => {
    const column = internalColumnsByField.value[col.field]

    if (column) {
      column.filters = [
        ...column.filters.filter(f => f.nonInteractive),
        ...col.filters.map(f => new FilterItem({ ...column, ...f })),
      ]
    }
  })

  syncToParent()
  $hide()
}

onMounted(() => {
  nextTick(syncFromParent)
})

const validation = provideQueryValidation()
</script>

<template>
  <Tooltip
    placement="top"
    :offset="8"
  >
    <template #trigger="{ props: props2 }">
      <Dialog
        :title="$t('queryBuilder.self')"
        :ui="{ base: 'h-auto max-h-9/10 min-h-100 w-280' }"
        position="top"
        dense
        @before-show="syncFromParent"
        @hide="syncFromParent"
      >
        <template #trigger="{ props: triggerProps }">
          <Btn
            size="sm"
            no-uppercase
            no-dim
            class="qb-dialog-btn rounded-lg border border-line/60 bg-surface text-muted hover:bg-hover hover:text-ink data-[active]:border-primary/40 data-[active]:bg-primary/8 data-[active]:text-primary-ink dark:bg-darker dark:data-[active]:bg-primary/30 dark:data-[active]:text-white"
            :data-active="queryBuilderHasChildren || undefined"
            icon="i-lucide:list-filter"
            :aria-label="$t('queryBuilder.self')"
            v-bind="{ ...props2, ...triggerProps }"
          />
        </template>

        <Form
          :label="$t('general.apply')"
          :submit-confirmation="false"
          :focus-first-input="false"
          no-edit-controls
          :ui="{
            controls: 'pt-1',
            content: 'p-0',
          }"
          @submit="handleSubmit"
        >
          <QueryBuilder
            ref="queryBuilderEl"
            v-bind="queryBuilderProps"
            v-model:items="queryBuilder"
            :columns="nonHelperFilterableColumns"
            editable
            :get-filter-component
          />
        </Form>
      </Dialog>
    </template>

    {{ $t('queryBuilder.self') }}
  </Tooltip>
</template>
