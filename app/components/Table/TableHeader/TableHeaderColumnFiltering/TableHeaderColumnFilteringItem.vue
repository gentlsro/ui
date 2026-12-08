<script setup lang="ts" vapor>
// Types
import type { ITableFilterItem } from '../../types/table-filter-item.type'

// Models
import type { TableColumn } from '../../models/table-column.model'

type IProps = {
  column: TableColumn
  item: ITableFilterItem
  modifyFnc?: (filter: ITableFilterItem, debounceMs?: number) => void
}

const props = defineProps<IProps>()
defineEmits<{ (e: 'remove:item'): void }>()

// Layout
const valueInputEl = useTemplateRef('valueInputEl')

const debounceFilterTriggerMs = computed(() => {
  const isRelevantComparator = props.column.filterComponent?.comparators
    .includes(props.item.comparator)

  return isRelevantComparator
    ? props.column.filterComponent?.debounceFilterTriggerMs
    : undefined
})

defineExpose({ focus: () => valueInputEl.value?.focus() })
</script>

<template>
  <div class="filtering-item flex flex-col gap-1.5">
    <div class="flex items-center gap-1">
      <TableHeaderColumnFilteringComparator
        :column
        :item
        editable
        class="grow"
        @update:model-value="modifyFnc?.(item)"
      />

      <!-- Remove -->
      <Btn
        icon="i-lucide:x"
        size="sm"
        tabindex="-1"
        class="filtering-item__remove shrink-0 rounded-md text-faint hover:bg-danger/10 hover:text-danger-ink"
        :title="$t('general.remove')"
        @click="$emit('remove:item')"
      />
    </div>

    <TableHeaderColumnFilteringValue
      ref="valueInputEl"
      :column
      :item
      editable
      :zod="{
        key: 'item.value',
        options: { scope: 'qb' },
      }"
      @update:model-value="modifyFnc?.(item, debounceFilterTriggerMs)"
    />
  </div>
</template>
