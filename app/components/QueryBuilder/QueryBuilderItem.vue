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
} = useQueryBuilderStore()

// Only the previous and current row should redraw when shared drag/hover state changes.
const isHovered = computed(() => hoveredItem.value === props.item)
const isDragged = computed(() => draggedItem.value?.row === props.item)

// Layout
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
    class="qb-row qb-item"
    :class="{
      'is-hovered': isHovered,
      'is-dragged': isDragged,
      'is-last-child': isLastChild,
      'no-drag': noDraggable || item.isNotDraggable,
      'no-dragover': item.isNotDragOverable,
      'is-smaller-screen': isSmallerScreen,
    }"
    :data-path="item.path"
    data-cy="qb-row"
    @mouseover.stop="hoveredItem = item"
    @mouseleave="hoveredItem = undefined"
  >
    <!-- Move handler -->
    <!-- Same height as the first input, so the handle sits at its middle -->
    <QueryBuilderMoveHandler
      v-if="!noDraggable && !item.isNotDraggable && editable"
      self-start
      h="8"
      m="t-1"
    />

    <div class="qb-item__content">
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
        :validation="validation.getMeta('field')"
        data-cy="qb-item__content-field"
        @update:model-value="handleFieldChange"
      >
        <template #option="{ item: option }">
          <QueryBuilderItemDataTypeShortcut
            :data-type="option.ref.dataType"
            class="relative top-2"
            self-start
            shrink-0
          />

          <span>
            {{ option.ref._label }}
          </span>
        </template>

        <template
          v-if="colSelected"
          #prepend
        >
          <div
            flex="~ center"
            m="l-1"
          >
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
          :extra-comparators="customFilterComponent?.comparators"
          :validation="validation.getMeta('comparator')"
          @update:comparator="handleComparatorChange"
        />

        <div
          :key="colSelected.field"
          flex="~"
        >
          <TableHeaderColumnFilteringValue
            ref="valueInputEl"
            :column="colSelected"
            :item
            :editable
            :validation="validation.getMeta('value')"
            class="qb-item__content-value"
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
      m="t-1 r-1"
      self="start"
      :aria-label="$t('queryBuilder.removeCondition', { field: colSelected?._label ?? item.field })"
      @click="handleRemoveCondition"
    />

    <slot name="append" />
  </li>
</template>

<style scoped lang="scss">
@use '#layers/ui/app/css/subtle-remove-btn-mixin.scss' as *;

.qb-item {
  @apply relative flex gap-2 rounded-lg p-l-2 min-h-10 m-r-2 m-l-5
    items-center bg-white dark:bg-darker border-1 border-true-gray-200 dark:border-true-gray-800;

  transition: border-color 0.15s ease-in-out;

  &.is-hovered {
    @apply border-true-gray-300 dark:border-true-gray-700 z-1;
  }

  &.is-dragged {
    @apply bg-primary/8 dark:bg-primary/20;
  }

  &__remove {
    @include subtle-remove-btn;
  }

  &.is-smaller-screen .qb-item__content {
    @apply flex-col;
  }

  &:not(.is-smaller-screen) .qb-item__content-field {
    @apply w-60 shrink-0;
  }

  &:not(.is-smaller-screen) .qb-item__content-comparator {
    @apply w-55 shrink-0;
  }

  &:not(.is-smaller-screen) .qb-item__content-value {
    @apply min-w-60;
  }
}

.qb-item__content {
  @apply flex gap-1 grow p-y-1;
}

.qb-item__content-field,
.qb-item__content-comparator {
  @apply max-w-80;
}

.qb-item.is-smaller-screen .qb-item__content-value {
  @apply min-w-80;
}

.qb-item:not(.no-drag) {
  &::before {
    @apply absolute content-empty -left-3 top-0 h-full
      border-l-1 border-true-gray-300 dark:border-true-gray-700;
  }

  &::after {
    @apply absolute content-empty -left-3 w-3
      border-b-1 border-true-gray-300 dark:border-true-gray-700;

    // This is kinda specificut it shouldn't really cause issues if we
    // don't mess with int sizes
    @apply top-19.5px;
  }
}

.qb-item.is-last-child::before {
  @apply h-19.5px;
}
</style>
