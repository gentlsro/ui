<script setup lang="ts" vapor generic="T extends IItem = IItem">
// Types
import type { ITableFilterItem } from '../Table/types/table-filter-item.type'

// Models
import type { TableColumn } from '../Table/models/table-column.model'

// Functions
import { useQueryBuilderItemUtils } from '../QueryBuilder/functions/useQueryBuilderItemUtils'

type IProps = {
  column: TableColumn<T>
  item: ITableFilterItem<T>
  modifyFnc?: (filter: ITableFilterItem<T>, debounceMs?: number) => void
}

const props = defineProps<IProps>()
defineEmits<{ (e: 'remove:item'): void }>()

const valueInputEl = useTemplateRef('valueInputEl')
const itemRef = toRef(props, 'item')
const { isNonValueComparator } = useQueryBuilderItemUtils(itemRef as Ref<ITableFilterItem>)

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
  <div class="pivot-filter-menu-item group/cond flex flex-col gap-0.5 rounded-custom border border-line-soft bg-surface-alt/60 p-1.5 transition-colors hover:border-line">
    <div class="pivot-filter-menu-item__comparator flex items-center gap-1 px-[3px]">
      <PivotFilterMenuComparator
        :column
        :item
        editable
        class="min-w-0 flex-1"
        @update:model-value="modifyFnc?.(item)"
      />

      <button
        type="button"
        tabindex="-1"
        class="grid size-6 shrink-0 place-items-center rounded-sm text-subtle/65 transition-colors group-hover/cond:text-subtle hover:bg-danger/12 hover:text-danger focus-visible:text-ink"
        :aria-label="$t('general.remove')"
        :title="$t('general.remove')"
        @click="$emit('remove:item')"
      >
        <div
          class="i-material-symbols:close-rounded size-3.5"
          aria-hidden="true"
        />
      </button>
    </div>

    <PivotFilterMenuValue
      v-if="!isNonValueComparator"
      ref="valueInputEl"
      :column
      :item
      editable
      @update:model-value="modifyFnc?.(item, debounceFilterTriggerMs)"
    />
  </div>
</template>
