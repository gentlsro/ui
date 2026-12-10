<script setup lang="ts" vapor>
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

const { isNonValueComparator, canUseSelectorComparator } = useQueryBuilderItemUtils(item)

const colSelected = computed(() => {
  return columns.value.find(col => col.field === item.value.field) as TableColumn<any>
})

const customFilterComponent = computed(() => {
  const customFilterComponent = colSelected.value?.filterComponent
  const isValidComparator = customFilterComponent?.comparators.includes(item.value.comparator)

  // When using a comparator that is defined to have a custom filter component, we use it
  if (customFilterComponent && isValidComparator) {
    return customFilterComponent
  }

  // When using a `getFilterComponent` prop, we use it
  if (getFilterComponentFnc.value && colSelected.value) {
    return getFilterComponentFnc.value(colSelected.value, item.value)
  }

  // Otherwise, we don't return anything
  return undefined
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

  // NOTE: When datatype changes OR we're using non-primitive comparators, we reset value
  const cfc = customFilterComponent.value // cfc ~ customFilterComponent abbreviation
  const isNonPrimitiveComparator = (cfc && !cfc.comparators)
    || cfc?.comparators?.includes(item.value.comparator)
    || canUseSelectorComparator(item.value.comparator, colSelected.value || col)

  if (
    col.dataType !== colSelected.value?.dataType
    || isNonPrimitiveComparator
  ) {
    item.value.value = undefined
  }

  item.value.field = field
  item.value.comparator = col.comparator
  item.value.filterField = col.filterField
  item.value.dataType = col.dataType
}

function handleComparatorChange() {
  // Focus value input
  nextTick(() => valueInputEl.value?.focus?.())
}

// Validation
const { validation } = useArk({
  name: 'QueryBuilderItem',
  state: item,
  schema: type({
    'field': 'string',
    'comparator': 'string',
    'value?': type('unknown.any').narrow((value, ctx) => {
      const isValid = isNonValueComparator.value ? isNil(value) : !isNil(value)

      if (!isValid) {
        ctx.reject(arkError({ message: $t('ark.errors.required') }))
      }

      return true
    }),
  }),
  scope: '_qb',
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
          <div class="ml-1 flex items-center justify-center">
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
