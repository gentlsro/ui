<script setup lang="ts">
import type { ComparatorEnum } from '$comparatorEnum'

// Types
import type { IQueryBuilderItem, IQueryBuilderItemProps } from './types/query-builder-item-props.type'

// Models
import type { TableColumn } from '../Table/models/table-column.model'

// Store
import { useQueryBuilderStore } from './query-builder.store'

// Constants
import { useQueryBuilderItemUtils } from './functions/useQueryBuilderItemUtils'
import { type } from 'arktype'
import { isFilterValueValid, useQueryValidationScope } from './functions/query-builder-validation'

const props = defineProps<IQueryBuilderItemProps>()
const emits = defineEmits<{
  (e: 'delete:row', item: IQueryBuilderItem): void
  (e: 'update:comparator', comparator: ComparatorEnum): void
}>()

const element = useTemplateRef<HTMLLIElement>('element')

defineExpose({
  element,
  focusInput: (input?: 'field' | 'comparator' | 'value') => {
    switch (input) {
      case 'field':
        fieldInputEl.value?.focus?.()
        break

      case 'comparator':
        comparatorInputEl.value?.focus?.()
        break

      case 'value':
        valueInputEl.value?.focus?.()
        break

      default:
        if (isNil(item.value.value)) {
          fieldInputEl.value?.focus?.()
        } else {
          valueInputEl.value?.focus?.()
        }

        break
    }
  },
})

// Store
const {
  columns,
  draggedItem,
  items,
  hoveredItem,
  isSmallerScreen,
  getFilterComponentFnc,
  itemIdToFocus,
  classes,
} = useQueryBuilderStore()

// Only the previous and current row should redraw when shared drag/hover state changes.
const isHovered = computed(() => hoveredItem.value === props.item)
const isDragged = computed(() => draggedItem.value?.row === props.item)

// Layout
const hasRail = computed(() => !props.noDraggable && !item.value.isNotDraggable && !props.embedded)
const fieldInputEl = useTemplateRef('fieldInputEl')
const comparatorInputEl = useTemplateRef('comparatorInputEl')
const valueInputEl = useTemplateRef<any>('valueInputEl')
const item = toRef(props, 'item') as Ref<IQueryBuilderItem>

const { canUseSelectorComparator, checkIsNonValueComparator } = useQueryBuilderItemUtils(item)

const colSelected = computed(() => {
  return columns.value.find(col => col.field === item.value.field) as TableColumn<any>
})

function usesCustomEditor(component?: { comparators?: ComparatorEnum[] }) {
  return !!component && (!component.comparators?.length || component.comparators.includes(item.value.comparator))
}

const customFilterComponent = computed(() => {
  const column = colSelected.value
  if (!column || usesCustomEditor(column.filterComponent)) {
    return column?.filterComponent
  }

  return getFilterComponentFnc.value?.(column, item.value)
})

// A condition that was just added gets its field focused
onMounted(() => {
  if (itemIdToFocus.value === item.value.id) {
    itemIdToFocus.value = undefined
    nextTick(() => fieldInputEl.value?.focus?.())
  }
})

function handleRemoveCondition() {
  if (props.removeFnc) {
    props.removeFnc({ ...item.value, misc: { column: colSelected.value } })

    return
  }

  const idx = item.value.path.split('.').pop()
  const parentPath = item.value.path.split('.').slice(0, -2).join('.')
  const parent = get(toValue(items), parentPath)

  parent.children = parent.children.toSpliced(idx, 1)

  emits('delete:row', item.value)
}

function handleFieldChange(field: string) {
  const col = columns.value.find(col => col.field === field)

  if (!col) {
    return
  }

  // Preserve compatible scalar values only. A list, custom editor or
  // comparator without a value must start with its own empty state.
  const previous = colSelected.value
  const wasCustom = usesCustomEditor(customFilterComponent.value)
  const comparator = item.value.comparator

  item.value.field = field
  item.value.comparator = col.comparator
  item.value.filterField = col.filterField
  item.value.dataType = col.dataType

  if (
    !previous || previous.dataType !== col.dataType
    || wasCustom || usesCustomEditor(customFilterComponent.value)
    || canUseSelectorComparator(comparator, previous)
    || canUseSelectorComparator(col.comparator, col)
    || checkIsNonValueComparator(comparator)
    || checkIsNonValueComparator(col.comparator)
  ) {
    item.value.value = undefined
  }
}

function handleComparatorChange() {
  // Focus value input
  nextTick(() => valueInputEl.value?.focus?.())
}

// Validation
const { validation } = useValidation({
  name: 'QueryBuilderItem',
  state: item,
  schema: type({
    'field': 'string',
    'comparator': 'string',
    'value?': 'unknown.any',
  }).narrow((condition, ctx) => {
    // Serialized conditions may omit value entirely. A field-level rule
    // would never run for that case.
    const valid = isFilterValueValid(condition.comparator as ComparatorEnum, condition.value)

    return valid || ctx.reject(arkError({ path: ['value'], message: $t('ark.errors.required') }))
  }),
  scope: useQueryValidationScope(),
})
</script>

<template>
  <li
    ref="element"
    data-slot="item"
    class="qb-row qb-item"
    :class="[
      classes.item,
      !embedded && classes.itemCard,
      !embedded && level && classes.itemNested,
      hasRail && classes.rail,
    ]"
    :data-path="item.path"
    :data-root="!level || undefined"
    :data-last="isLastChild || undefined"
    :data-hovered="isHovered || undefined"
    :data-dragged="isDragged || undefined"
    :data-no-drag="noDraggable || item.isNotDraggable || undefined"
    :data-no-dragover="item.isNotDragOverable || undefined"
    data-cy="qb-row"
    @mouseover.stop="hoveredItem = item"
    @mouseleave="hoveredItem = undefined"
  >
    <!-- Move handler -->
    <!-- Same height as the first input, so the handle sits at its middle -->
    <QueryBuilderMoveHandler
      v-if="!noDraggable && !item.isNotDraggable && editable"
      class="mt-[7px] h-8 self-start"
    />

    <div
      data-slot="item-content"
      class="qb-item__content"
      :class="classes.itemContent"
      :data-compact="isSmallerScreen || undefined"
    >
      <!-- Field selector -->
      <Selector
        ref="fieldInputEl"
        :model-value="item.field"
        :options="columns"
        emit-key
        size="sm"
        option-key="field"
        option-label="_label"
        :readonly="!editable"
        class="qb-item__content-field"
        :class="[classes.itemField, !isSmallerScreen && classes.itemFieldWide]"
        :validation="validation.getMeta('field')"
        data-cy="qb-item__content-field"
        @update:model-value="handleFieldChange"
      >
        <template #option="{ item: option }">
          <QueryBuilderItemDataTypeShortcut
            :data-type="option.ref.dataType"
            class="relative top-2 shrink-0 self-start"
          />

          <span>
            {{ option.ref._label }}
          </span>
        </template>

        <template
          v-if="colSelected"
          #prepend
        >
          <div class="ml-2 flex items-center justify-center">
            <QueryBuilderItemDataTypeShortcut :data-type="colSelected.dataType" />
          </div>
        </template>
      </Selector>

      <template v-if="item.field && colSelected">
        <TableHeaderColumnFilteringComparator
          ref="comparatorInputEl"
          :column="colSelected"
          :item
          :editable
          class="qb-item__content-comparator"
          :class="[classes.itemComparator, !isSmallerScreen && classes.itemComparatorWide]"
          :extra-comparators="customFilterComponent?.comparators"
          :validation="validation.getMeta('comparator')"
          @update:comparator="handleComparatorChange"
        />

        <div
          :key="colSelected.field"
          :class="classes.itemValueWrapper"
        >
          <TableHeaderColumnFilteringValue
            ref="valueInputEl"
            :column="colSelected"
            :item
            :editable
            :validation="validation.getMeta('value')"
            class="qb-item__content-value"
            :class="isSmallerScreen ? classes.itemValueCompact : classes.itemValue"
          />
        </div>
      </template>
    </div>

    <!-- Remove condition -->
    <Btn
      v-if="!noRemove && editable"
      size="sm"
      icon="i-lucide:x"
      class="qb-item__remove"
      :class="classes.itemRemove"
      :aria-label="$t('queryBuilder.removeCondition', { field: colSelected?._label ?? item.field })"
      @click="handleRemoveCondition"
    />

    <slot name="append" />
  </li>
</template>
