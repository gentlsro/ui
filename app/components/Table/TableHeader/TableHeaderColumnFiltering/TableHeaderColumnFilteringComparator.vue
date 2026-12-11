<script setup lang="ts" vapor>
import type { ComparatorEnum } from '$comparatorEnum'

// Types
import type { ITableFilterItem } from '../../types/table-filter-item.type'

// Models
import type { TableColumn } from '../../models/table-column.model'

// Components
import TableHeaderColumnFilteringComparatorIcon from './TableHeaderColumnFilteringComparatorIcon.vue'

// Functions
import { getAvailableComparators } from '../../functions/get-available-comparators'
import { useQueryBuilderItemUtils } from '../../../QueryBuilder/functions/useQueryBuilderItemUtils'

// Store
import { useTableStore } from '../../stores/table.store'

type IProps = {
  column: TableColumn
  // (the column filter menu draws it as a compact bare select; the query builder as a field like its neighbours)
  bare?: boolean
  editable?: boolean
  extraComparators?: ComparatorEnum[]
  // (a column filter or a query builder condition: its id keeps its own comparator in the list)
  item: ITableFilterItem & { id?: string | number }
}

const props = defineProps<IProps>()

const emits = defineEmits<{
  (e: 'update:comparator', val: ComparatorEnum): void
}>()

defineExpose({
  focus: () => comparatorInputEl.value?.focus(),
})

// Store
const { allowComparatorsOfSameType, modifiers } = useTableStore()

// Layout
const comparatorInputEl = useTemplateRef('comparatorInputEl')
const item = toRef(props, 'item')
const column = toRef(props, 'column')

const {
  checkIsSelectorComparator,
  checkIsNonValueComparator,
} = useQueryBuilderItemUtils(item)

const comparators = computed(() => {
  if (!column.value) {
    return []
  }

  return getAvailableComparators(column.value.dataType, {
    includeSelectorComparators: !!column.value.getDistinctData,
    allowedComparators: column.value.comparators,
    extraComparators: [
      ...(column.value.extraComparators ?? []),
      ...(props.extraComparators ?? []),
    ],
  }).map(comparator => ({
    id: comparator,
    label: $t(`comparator.${comparator.replaceAll('.', '|')}`),
  }))
})

const usedComparators = computed(() => {
  if (!column.value || allowComparatorsOfSameType.value) {
    return []
  }

  // The filter being edited keeps its own comparator in the list
  return column.value.filters
    .filter(filter => filter.id !== item.value.id)
    .map(filter => filter.comparator)
})

function handleComparatorChange(comparator: ComparatorEnum) {
  const { onFilterItemChange } = modifiers.value ?? {}

  onFilterItemChange?.({
    item: item.value,
    change: { comparator },
  })

  // If the comparator was a selector comparator and now it's not, reset the value
  // If the comparator was not a selector comparator and now it is, reset the value
  const wasSelectComparator = checkIsSelectorComparator(item.value.comparator)
  const isSelectComparator = checkIsSelectorComparator(comparator)

  // Same for empty comparator
  const wasEmptyComparator = checkIsNonValueComparator(item.value.comparator)
  const _isEmptyComparator = checkIsNonValueComparator(comparator)

  // Same for [AGO, NOT_AGO, UNTIL, NOT_UNTIL] comparator
  // const wasTimeAgoComparator = [
  //   ComparatorEnum.AGO,
  //   ComparatorEnum.NOT_AGO,
  //   ComparatorEnum.UNTIL,
  //   ComparatorEnum.NOT_UNTIL,
  // ].includes(item.value.comparator)

  // const isTimeAgoComparator = [
  //   ComparatorEnum.AGO,
  //   ComparatorEnum.NOT_AGO,
  //   ComparatorEnum.UNTIL,
  //   ComparatorEnum.NOT_UNTIL,
  // ].includes(comparator)

  // if (wasTimeAgoComparator && !isTimeAgoComparator) {
  //   item.value.value = undefined
  // }

  // if (!wasTimeAgoComparator && isTimeAgoComparator) {
  //   item.value.value = undefined
  // }

  if (wasSelectComparator && !isSelectComparator) {
    item.value.value = undefined
  }

  if (!wasSelectComparator && isSelectComparator) {
    item.value.value = []
  }

  if (wasEmptyComparator && !_isEmptyComparator) {
    item.value.value = undefined
  }

  if (!wasEmptyComparator && _isEmptyComparator) {
    item.value.value = undefined
  }

  item.value.comparator = comparator
  emits('update:comparator', comparator)
}
</script>

<template>
  <Selector
    ref="comparatorInputEl"
    :model-value="item.comparator"
    :options="comparators"
    emit-key
    :size="bare ? 'xs' : 'sm'"
    :variant="bare ? 'bare' : undefined"
    :readonly="!editable"
    :list-props="{ hiddenItems: usedComparators }"
    no-sort
    :clearable="false"
    :class="bare && 'rounded-sm transition-colors hover:bg-hover'"
    :ui="bare ? { control: 'text-xs font-medium text-ink' } : undefined"
    data-cy="comparator"
    @update:model-value="handleComparatorChange"
  >
    <template #option="{ item: option }">
      <Tooltip
        placement="right"
        :content="{
          title: option.label,
          description: $t(`comparator.${option.id.replaceAll('.', '|')}Description`),
        }"
      >
        <template #trigger="{ props: triggerProps }">
          <span
            class="flex grow items-center gap-2"
            v-bind="triggerProps"
          >
            <TableHeaderColumnFilteringComparatorIcon :comparator="option.id" />
            {{ option.label }}
          </span>
        </template>
      </Tooltip>
    </template>

    <template
      v-if="!bare"
      #prepend
    >
      <TableHeaderColumnFilteringComparatorIcon
        :comparator="item.comparator"
        class="ml-2"
      />
    </template>
  </Selector>
</template>
