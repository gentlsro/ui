<script setup lang="ts" vapor>
// Types
import type { ITableLayout } from './types/table-layout.type'
import type { ITableSortItem } from './types/table-sort-item.type'

// Store
import { useTableStore } from './stores/table.store'
import { tableSaveLayout } from './functions/table-save-layout'
import { tableDeleteLayout } from './functions/table-delete-layout'
import { tableSerializeFilters } from './functions/table-serialize-filters'
import { tableSerializeSorting } from './functions/table-serialize-sorting'
import { tableSerializeGroupBy } from './functions/table-group-codec'
import { tableSerializeSelect } from './functions/table-serialize-select'
import { tableExtractDataFromUrl } from './functions/table-extract-data-from-url'
import { type } from 'arktype'

type IProps = {
  layout?: ITableLayout
  modelValue?: boolean
  search?: string
}

const props = defineProps<IProps>()
const emits = defineEmits<{ (e: 'hide'): void }>()

// Utils
const route = useRoute()
const { isLoading, fn } = useFn({
  source: { type: 'component', name: 'TableLayoutSaveDialog' },
})

// Store
const tableStore = useTableStore()
const {
  internalColumns,
  modifiers,
  state,
  customData,
  rowKey,
} = tableStore

// Helpers
function getUnifiedSchema(schema: string | URLSearchParams) {
  const { filters, queryBuilder, sort, visibleColumns, groupBy } = tableExtractDataFromUrl({
    columns: internalColumns.value,
    modifiers: modifiers.value,
    searchParams: schema,
  })

  const sortItems = sort.map(s => ({ ...s, direction: s.sort })) as ITableSortItem[]
  const filtersSerialized = serializeFilters(filters)
  const queryBuilderSerialized = serializeFilters(queryBuilder)
  const sortingSerialized = serializeSorting({ sortItems, rowKey: rowKey.value })
  const selectSerialized = serializeSelectedColumns({ select: visibleColumns })

  return {
    filters: filtersSerialized,
    queryBuilder: queryBuilderSerialized,
    sorting: sortingSerialized,
    select: selectSerialized,
    grouping: tableSerializeGroupBy(groupBy ?? []),
  }
}

// Utils
const {
  saveLayout = tableSaveLayout,
  deleteLayout = tableDeleteLayout,
  serializeFilters = tableSerializeFilters,
  serializeSorting = tableSerializeSorting,
  serializeSelectedColumns = tableSerializeSelect,
} = modifiers.value ?? {}

// Layout
const model = defineModel<boolean>({ default: false })
const {
  model: layout,
  syncFromParent,
} = useRefReset<ITableLayout>(() => props.layout ?? { name: props.search ?? '' } as ITableLayout)

const toSave = ref({
  columns: false,
  filters: false,
  sorting: false,
  grouping: false,
  isPublic: false,
  isDefault: false,
})

const urlSearchParams = computed(() => {
  return new URLSearchParams(route.query as Record<string, string>)
})

const urlSchema = computed(() => {
  return getUnifiedSchema(urlSearchParams.value)
})

const canBeSaved = computed(() => {
  return (toSave.value.columns)
    || (toSave.value.filters && !!(urlSchema.value.filters || urlSchema.value.queryBuilder))
    || (toSave.value.sorting && !!urlSchema.value.sorting)
    || (toSave.value.grouping && !!urlSchema.value.grouping)
})

function loadLayout() {
  syncFromParent()

  const {
    filters,
    queryBuilder,
    sorting,
    select,
    grouping,
  } = getUnifiedSchema(props.layout?.schema ?? urlSearchParams.value)

  toSave.value = {
    columns: !!select,
    filters: !!filters || !!queryBuilder,
    sorting: !!sorting,
    grouping: !!grouping,
    isPublic: props.layout?.isPublic ?? false,
    isDefault: props.layout?.isDefault ?? false,
  }
}

function handleHide() {
  validation.reset()
  emits('hide')
}

async function handleSave() {
  const { isValid } = validation.validate()

  if (!isValid) {
    return
  }

  const _toSave = Object.entries(toSave.value)
    .filter(([_, isSaved]) => isSaved)
    .map(([key]) => key as 'columns' | 'filters' | 'sorting' | 'grouping')

  await saveLayout({
    tablePayload: tableStore.getFetchPayload(),
    layout: layout.value,
    toSave: _toSave,
    layouts: state.value.layouts,
    modifiers: modifiers.value,
    customData: customData.value,
    isPublic: toSave.value.isPublic,
    isDefault: toSave.value.isDefault,
    rowKey: rowKey.value,
    fn,
  })

  $hide()
}

async function handleDelete() {
  await deleteLayout({
    layout: layout.value,
    layouts: state.value.layouts,
    customData: customData.value,
    fn,
  })

  $hide()
}

// Validation
const { validation } = useArk({
  name: 'TableLayoutSaveDialog',
  state: layout,
  schema: type({ name: 'string > 0' }),
  scope: '_layoutSaveDialog',
})

// Styles
const headerClass = 'pb-1 text-xs font-medium text-subtle'
</script>

<template>
  <Dialog
    v-model="model"
    manual
    :title="$t('table.layoutSave')"
    :ui="{ base: 'h-auto w-150', content: 'px-3 pt-3 pb-1' }"
    @before-show="loadLayout"
    @hide="handleHide"
  >
    <Form
      :ui="{
        content: 'static grid grow-0 p-0 md:grid-cols-2',
        controls: 'mt-3 px-0 pb-0!',
      }"
      :submit-btn-props="{ size: 'sm' }"
      no-shortcuts
      no-edit-controls
      :loading="isLoading"
      :submit-disabled="!canBeSaved"
      :submit-confirmation="false"
      @submit="handleSave"
    >
      <TextInput
        v-model="layout.name"
        :label="$t('table.layoutName')"
        stack-label
        class="md:col-span-2"
        :validation-path="{ path: 'name', scope: '_layoutSaveDialog' }"
      />

      <Separator :ui="{ base: 'my-2 md:col-span-2' }" />

      <!-- Left -->
      <div class="flex flex-col gap-2 md:h-60">
        <div :class="headerClass">
          {{ $t('table.layoutSaveEntities') }}
        </div>

        <!-- Columns -->
        <Toggle
          v-model="toSave.columns"
          class="bg-surface px-2"
          :label="$t('table.saveColumns')"
        >
          <template #prepend>
            <div class="i-lucide:columns-3 size-4.5 text-subtle" />
          </template>
        </Toggle>

        <!-- Filters -->
        <Toggle
          v-model="toSave.filters"
          class="bg-surface px-2"
          :label="$t('table.saveFilters')"
        >
          <template #prepend>
            <div class="i-lucide:list-filter size-4.5 text-subtle" />
          </template>

          <template #append>
            <Tooltip v-if="!urlSchema.filters && !urlSchema.queryBuilder && toSave.filters">
              <template #trigger="{ props: triggerProps }">
                <div v-bind="triggerProps">
                  <div class="i-lucide:triangle-alert size-4.5 text-warning-ink" />
                </div>
              </template>

              <span class="text-warning-ink">
                {{ $t('table.emptyFilters') }}
              </span>
            </Tooltip>
          </template>
        </Toggle>

        <!-- Sort -->
        <Toggle
          v-model="toSave.sorting"
          class="bg-surface px-2"
          :label="$t('table.saveSort')"
        >
          <template #prepend>
            <div class="i-lucide:arrow-up-down size-4.5 text-subtle" />
          </template>

          <template #append>
            <Tooltip v-if="!urlSchema.sorting && toSave.sorting">
              <template #trigger="{ props: triggerProps }">
                <div v-bind="triggerProps">
                  <div class="i-lucide:triangle-alert size-4.5 text-warning-ink" />
                </div>
              </template>

              <span class="text-warning-ink">
                {{ $t('table.emptySorting') }}
              </span>
            </Tooltip>
          </template>
        </Toggle>

        <!-- Grouping -->
        <Toggle
          v-model="toSave.grouping"
          class="bg-surface px-2"
          :label="$t('table.saveGrouping')"
        >
          <template #prepend>
            <div class="i-lucide:list-tree size-4.5 text-subtle" />
          </template>

          <template #append>
            <Tooltip v-if="!urlSchema.grouping && toSave.grouping">
              <template #trigger="{ props: triggerProps }">
                <div v-bind="triggerProps">
                  <div class="i-lucide:triangle-alert size-4.5 text-warning-ink" />
                </div>
              </template>

              <span class="text-warning-ink">
                {{ $t('table.emptyGrouping') }}
              </span>
            </Tooltip>
          </template>
        </Toggle>
      </div>

      <!-- Right -->
      <div class="flex flex-col gap-2 max-md:pt-6 md:h-60">
        <div :class="headerClass">
          {{ $t('table.layoutSaveOptions') }}
        </div>

        <!-- Public -->
        <Toggle
          v-model="toSave.isPublic"
          class="bg-surface px-2"
          :label="$t('table.savePublic')"
        >
          <template #prepend>
            <div class="i-lucide:globe size-4.5 text-subtle" />
          </template>
        </Toggle>

        <Toggle
          v-model="toSave.isDefault"
          class="bg-surface px-2"
          :label="$t('table.saveDefault')"
        >
          <template #prepend>
            <div class="i-lucide:star size-4.5 text-subtle" />
          </template>
        </Toggle>
      </div>

      <!-- Notify that layout cannot be saved -->
      <Banner
        v-if="!canBeSaved"
        variant="info"
        outlined
        class="md:col-span-2"
        :label="$t('table.layoutStateAtLeastOneEntityToSave')"
      />

      <template #controls="controlsProps">
        <FormControls
          v-bind="controlsProps"
          :label="$t('general.save')"
          :submit-btn-props="{ size: 'sm' }"
          class="pt-2"
        >
          <template
            v-if="layout.id"
            #prepend
          >
            <!-- (a fragment: its button takes `size` through `btnProps`) -->
            <CrudBtnDelete
              :btn-props="{ size: 'sm' }"
              :label="$t('table.layoutDelete')"
              @delete="handleDelete"
            />
          </template>
        </FormControls>
      </template>
    </Form>
  </Dialog>
</template>
