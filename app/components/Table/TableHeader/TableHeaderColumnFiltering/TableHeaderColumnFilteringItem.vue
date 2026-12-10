<script setup lang="ts" vapor>
// Types
import type { ITableFilterItem } from '../../types/table-filter-item.type'

// Models
import type { TableColumn } from '../../models/table-column.model'

// Functions
import { useQueryBuilderItemUtils } from '../../../QueryBuilder/functions/useQueryBuilderItemUtils'

type IProps = {
  column: TableColumn
  item: ITableFilterItem
  modifyFnc?: (filter: ITableFilterItem, debounceMs?: number) => void
}

const props = defineProps<IProps>()
defineEmits<{ (e: 'remove:item'): void }>()

// Layout
const valueInputEl = useTemplateRef('valueInputEl')
const itemRef = toRef(props, 'item')
const { isNonValueComparator } = useQueryBuilderItemUtils(itemRef)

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
  <div class="filtering-item group/cond flex flex-col gap-0.5 rounded-custom border border-line-soft bg-surface-alt/60 p-1.5 transition-colors hover:border-line">
    <div class="flex items-center gap-1 px-[3px]">
      <TableHeaderColumnFilteringComparator
        :column
        :item
        bare
        editable
        class="min-w-0 flex-1"
        @update:model-value="modifyFnc?.(item)"
      />

      <!-- Remove -->
      <button
        type="button"
        tabindex="-1"
        class="filtering-item__remove grid size-6 shrink-0 place-items-center rounded-sm text-subtle/65 transition-colors group-hover/cond:text-subtle hover:bg-danger/12 hover:text-danger focus-visible:text-ink"
        :title="$t('general.remove')"
        :aria-label="$t('general.remove')"
        @click="$emit('remove:item')"
      >
        <div
          class="i-material-symbols:close-rounded size-3.5"
          aria-hidden="true"
        />
      </button>
    </div>

    <TableHeaderColumnFilteringValue
      v-if="!isNonValueComparator"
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
