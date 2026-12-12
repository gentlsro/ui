<script setup lang="ts">
import type { ComparatorEnum } from '$comparatorEnum'

// Types
import type { IQueryBuilderGroup, IQueryBuilderGroupProps } from './types/query-builder-group-props.type'

// Store
import { useQueryBuilderStore } from './query-builder.store'

const props = defineProps<IQueryBuilderGroupProps>()
const emits = defineEmits<{
  (e: 'delete:row', item: IQueryBuilderGroup): void
}>()

const element = useTemplateRef<HTMLUListElement>('element')

defineExpose({ element })

// Store
const {
  allowNegation,
  draggedItem,
  items,
  hoveredItem,
  maxNestingLevel,
  collapsedById,
  columns,
  itemIdToFocus,
  classes,
} = useQueryBuilderStore()

// Only the previous and current row should redraw when shared drag/hover state changes.
const isHovered = computed(() => hoveredItem.value === props.item)
const isDragged = computed(() => draggedItem.value?.row === props.item)

// Layout
const group = toRef(props, 'item')

const isNegated = computed(() => {
  return group.value.condition === 'NOT_AND' || group.value.condition === 'NOT_OR'
})

function handleSetCondition(val: 'AND' | 'OR') {
  const isNegated = group.value.condition === 'NOT_AND' || group.value.condition === 'NOT_OR'

  group.value.condition = (isNegated ? `NOT_${val}` : val) as 'AND' | 'OR' | 'NOT_AND' | 'NOT_OR'
}

function handleSetNegation() {
  switch (group.value.condition) {
    case 'AND':
      group.value.condition = 'NOT_AND'
      break

    case 'OR':
      group.value.condition = 'NOT_OR'
      break

    case 'NOT_AND':
      group.value.condition = 'AND'
      break

    case 'NOT_OR':
      group.value.condition = 'OR'
      break

    default:
      break
  }
}

function handleAddCondition() {
  // Prefilled with the first column, like the inline query builder
  const firstColumn = toValue(columns)[0]
  const id = generateUUID()

  group.value.children = [
    ...group.value.children,
    {
      id,
      field: firstColumn?.field as string,
      filterField: firstColumn?.filterField as string,
      comparator: firstColumn?.comparator as ComparatorEnum,
      dataType: firstColumn?.dataType,
      value: undefined as unknown as string,
      path: `${group.value.path}.children.${group.value.children.length}`,
    },
  ]

  itemIdToFocus.value = id
}

function handleAddGroup() {
  group.value.children = [
    ...group.value.children,
    {
      id: generateUUID(),
      isGroup: true,
      children: [],
      condition: 'AND',
      path: `${group.value.path}.children.${group.value.children.length}`,
    },
  ]
}

function handleRemoveGroup() {
  const idx = group.value.path.split('.').pop()
  const parentPath = props.item.path.split('.').slice(0, -2).join('.')
  const parent = get(toValue(items), parentPath)

  parent.children.splice(idx, 1)

  parent.children = [...parent.children]

  emits('delete:row', group.value)
}

// Collapsing
const collapseProps = computed(() => {
  return collapsedById.value[props.item.id]
    ? {
        label: $t('queryBuilder.expand'),
        icon: 'i-lucide:chevron-right size-6!',
      }
    : {
        label: $t('queryBuilder.collapse'),
        icon: 'i-lucide:chevron-right rotate-90 size-6!',
      }
})
</script>

<template>
  <ul
    ref="element"
    data-slot="group"
    class="qb-row qb-group"
    :class="[classes.group, level && [classes.groupNested, classes.rail]]"
    :data-path="item.path"
    :data-root="!level || undefined"
    :data-last="isLastChild || undefined"
    :data-hovered="isHovered || undefined"
    :data-dragged="isDragged || undefined"
    :data-no-drag="item.isNotDraggable || undefined"
    :data-no-dragover="item.isNotDragOverable || undefined"
    @mouseover.stop="hoveredItem = item"
    @mouseleave="hoveredItem = undefined"
  >
    <!-- Group row -->
    <div
      data-slot="group-row"
      class="qb-group-row"
      :class="classes.groupRow"
    >
      <QueryBuilderMoveHandler v-if="level && !item.isNotDraggable && editable" />

      <!-- Condition -->
      <div
        data-slot="condition"
        :class="classes.groupCondition"
      >
        <!-- Negation -->
        <Btn
          v-if="!noConditionChange && allowNegation"
          size="xs"
          icon="i-lucide:circle-slash"
          class="qb-group-negation"
          :class="classes.groupNegation"
          no-dim
          :disabled="!editable"
          :aria-pressed="isNegated"
          :aria-label="$t('queryBuilder.negation2')"
          :tooltip="{ label: $t('queryBuilder.negation2') }"
          @click="handleSetNegation"
        />

        <!-- And -->
        <Btn
          class="qb-group-condition__option"
          :class="classes.groupConditionOption"
          :label="$t('queryBuilder.and')"
          size="xs"
          no-uppercase
          :disabled="!editable"
          :aria-pressed="item.condition === 'AND' || item.condition === 'NOT_AND'"
          @click="handleSetCondition('AND')"
        />

        <!-- Or -->
        <Btn
          v-if="!noConditionChange"
          class="qb-group-condition__option"
          :class="classes.groupConditionOption"
          :label="$t('queryBuilder.or')"
          size="xs"
          no-uppercase
          :disabled="!editable"
          :aria-pressed="item.condition === 'OR' || item.condition === 'NOT_OR'"
          @click="handleSetCondition('OR')"
        />
      </div>

      <!-- Controls -->
      <div
        v-if="!noAdd && editable"
        data-slot="controls"
        :class="classes.groupControls"
      >
        <!-- Add condition -->
        <Btn
          icon="i-lucide:plus"
          :label="$t('queryBuilder.addCondition')"
          :class="classes.groupControlsBtn"
          no-uppercase
          no-dim
          size="xs"
          @click="handleAddCondition"
        />

        <!-- Add group -->
        <Btn
          v-if="maxNestingLevel > level"
          icon="i-lucide:list-plus"
          :label="$t('queryBuilder.addGroup')"
          :class="classes.groupControlsBtn"
          no-uppercase
          no-dim
          size="xs"
          @click="handleAddGroup"
        />
      </div>

      <!-- Actions -->
      <div
        data-slot="actions"
        :class="classes.groupActions"
      >
        <!-- Collapse -->
        <Tooltip>
          <template #trigger="{ props: triggerProps }">
            <Btn
              size="xs"
              no-uppercase
              :icon="collapseProps.icon"
              :class="classes.groupActionsBtn"
              :aria-label="collapseProps.label"
              :aria-expanded="!collapsedById[item.id]"
              v-bind="triggerProps"
              @click="collapsedById[item.id] = !collapsedById[item.id]"
            />
          </template>

          {{ collapseProps.label }}
        </Tooltip>

        <!-- Remove group -->
        <Btn
          v-if="editable"
          class="qb-group-actions__remove"
          :class="[classes.groupActionsBtn, classes.groupRemove]"
          icon="i-lucide:trash-2"
          size="xs"
          :aria-label="$t('queryBuilder.removeGroup')"
          :disabled="!level"
          @click="handleRemoveGroup"
        />
      </div>
    </div>

    <!-- Collapse changes visibility only. Rows still own validation for the submitted model. -->
    <QueryBuilderRow
      v-for="(child, idx) in item.children"
      :key="child.id"
      :hidden="!!collapsedById[item.id]"
      :item="child"
      :parent="item"
      :remove-fnc
      :modify-fnc
      :level="level + 1"
      :editable
      :is-last-child="idx === item.children.length - 1"
    />

    <!-- Empty group -->
    <li
      v-if="!item.children.length && !collapsedById[item.id]"
      data-slot="group-empty"
      class="qb-group-empty"
      :class="classes.groupEmpty"
    >
      {{ $t('queryBuilder.emptyGroup') }}
    </li>
  </ul>
</template>
