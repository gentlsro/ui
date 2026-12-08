<script setup lang="ts" vapor>
import type { ComparatorEnum } from '$comparatorEnum'

// Types
import type { IQueryBuilderGroup, IQueryBuilderGroupProps } from './types/query-builder-group-props.type'

// Store
import { getQueryBuilderLevelColor, QUERY_BUILDER_HIGHLIGHT_COLOR_KEY, useQueryBuilderStore } from './query-builder.store'

const props = withDefaults(defineProps<IQueryBuilderGroupProps>(), {
  noAdd: undefined,
})
const emits = defineEmits<{
  (e: 'delete:row', item: IQueryBuilderGroup): void
}>()

// Store
const { columns, items, queryBuilderEl, allowNegation, classes } = useQueryBuilderStore()

// Layout
const item = toRef(props, 'item')
const isHovered = ref(false)
const conditionMenuEl = useTemplateRef('conditionMenuEl')
const conditionBtnEl = useTemplateRef('conditionBtnEl')

const levelColor = computed(() => getQueryBuilderLevelColor(props.level))
const isNegated = computed(() => item.value.condition === 'NOT_AND' || item.value.condition === 'NOT_OR')

// Highlight
// When the condition is hovered, all rows of the group are highlighted, including
// the rows of nested groups, so the whole bracketed expression is outlined
const parentHighlightColor = inject(QUERY_BUILDER_HIGHLIGHT_COLOR_KEY, undefined)

const highlightColor = computed(() => {
  if (isHovered.value) {
    return getQueryBuilderLevelColor(props.level + 1)
  }

  return parentHighlightColor?.value
})

provide(QUERY_BUILDER_HIGHLIGHT_COLOR_KEY, highlightColor)

function handleSetCondition(val: 'AND' | 'OR') {
  item.value.condition = (isNegated.value ? `NOT_${val}` : val) as 'AND' | 'OR' | 'NOT_AND' | 'NOT_OR'
  conditionMenuEl.value?.hide()
}

let openItemTimer: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => clearTimeout(openItemTimer))

function handleAddCondition(useParent?: boolean) {
  const parent = useParent ? props.parent : item.value

  if (!parent) {
    return
  }

  const newPath = `${parent.path}.children.${parent.children.length}`
  const firstColumn = toValue(columns)[0]

  parent.children = [
    ...parent.children,
    {
      id: generateUUID(),
      field: firstColumn?.field as string,
      filterField: firstColumn?.filterField as string,
      comparator: firstColumn?.comparator as ComparatorEnum,
      value: undefined as unknown as string,
      path: newPath,
      dataType: firstColumn?.dataType,
    },
  ]

  clearTimeout(openItemTimer)
  openItemTimer = setTimeout(() => {
    const addedEl = queryBuilderEl.value?.querySelector<HTMLElement>(`[data-path="${newPath}"]`)
    if (addedEl?.isConnected) {
      addedEl.click()
    }
  }, 150)
}

function handleSetNegation() {
  switch (item.value.condition) {
    case 'AND':
      item.value.condition = 'NOT_AND'
      break

    case 'OR':
      item.value.condition = 'NOT_OR'
      break

    case 'NOT_AND':
      item.value.condition = 'AND'
      break

    case 'NOT_OR':
      item.value.condition = 'OR'
      break

    default:
      break
  }

  conditionMenuEl.value?.hide()
}

function handleRemoveGroup() {
  const idx = item.value.path.split('.').pop()
  const parentPath = props.item.path.split('.').slice(0, -2).join('.')
  const parent = get(toValue(items), parentPath)

  parent.children.splice(idx, 1)

  parent.children = [...parent.children]

  emits('delete:row', item.value)
}
</script>

<template>
  <!-- Condition -->
  <!-- The root condition is meaningless until it joins at least two conditions -->
  <Menu
    v-if="level !== 0 || item.children.length > 1"
    ref="conditionMenuEl"
    :no-arrow="false"
  >
    <template #trigger="{ props: triggerProps }">
      <Btn
        ref="conditionBtnEl"
        :label="$t(`queryBuilder.${item.condition.toLowerCase()}`)"
        size="xs"
        data-slot="condition"
        class="condition-btn"
        :class="[
          level === 0 ? classes.inlineConditionRoot : classes.inlineCondition,
          isFirstChild && classes.inlineOpenBracket,
        ]"
        :style="{ '--bracketColor': levelColor }"
        no-dim
        :data-path="item.path"
        :data-root="level === 0 || undefined"
        :data-first="isFirstChild || undefined"
        :data-negated="isNegated || undefined"
        :disabled="noConditionChange || !editable"
        v-bind="triggerProps"
        @mouseenter="isHovered = true"
        @mouseleave="isHovered = false"
      >
        <Tooltip
          v-if="noConditionChange"
          :reference-target="conditionBtnEl"
          :ui="{ content: classes.inlineConditionTooltip }"
          :offset="12"
        >
          {{ $t('table.columnFiltersHint') }}
        </Tooltip>
      </Btn>
    </template>

    <!-- Condition - And -->
    <Btn
      size="xs"
      :label="$t('queryBuilder.and')"
      :class="classes.inlineConditionOption"
      :aria-pressed="item.condition === 'AND' || item.condition === 'NOT_AND'"
      :data-negated="isNegated || undefined"
      @click="handleSetCondition('AND')"
    />

    <!-- Condition - Or -->
    <Btn
      size="xs"
      :label="$t('queryBuilder.or')"
      :class="classes.inlineConditionOption"
      :aria-pressed="item.condition === 'OR' || item.condition === 'NOT_OR'"
      :data-negated="isNegated || undefined"
      @click="handleSetCondition('OR')"
    />

    <Separator
      v-if="allowNegation"
      spaced
    />

    <!-- Negation -->
    <Toggle
      v-if="allowNegation"
      size="xs"
      :label="$t('queryBuilder.negation')"
      :model-value="isNegated"
      @update:model-value="handleSetNegation"
    />

    <!-- Delete btn -->
    <Btn
      v-if="level"
      size="xs"
      :label="$t('general.remove')"
      preset="TRASH"
      @click="handleRemoveGroup"
    />
  </Menu>

  <!-- Children -->
  <QueryBuilderRowInline
    v-for="(child, idx) in item.children"
    :key="child.id"
    :item="child"
    :level="level + 1"
    :parent="item"
    :is-last-child="idx === item.children.length - 1"
    :is-first-child="idx === 0"
    :no-add
    :remove-fnc
    :modify-fnc
    :editable
    @add:row="handleAddCondition()"
  />

  <Btn
    v-if="isLastChild && !noAdd && editable"
    size="xs"
    preset="ADD"
    :aria-label="$t('queryBuilder.addCondition')"
    data-slot="close-bracket"
    class="last-child-bracket"
    :class="classes.inlineCloseBracket"
    :style="{ '--bracketColor': levelColor, 'color': levelColor }"
    @click="handleAddCondition(true)"
  />

  <!-- Close bracket (When no add button is present) -->
  <div
    v-else-if="isLastChild"
    data-slot="close-bracket"
    class="last-child-bracket"
    :class="classes.inlineCloseBracket"
    :style="{ '--bracketColor': levelColor }"
    aria-hidden="true"
  >
    &ZeroWidthSpace;
  </div>
</template>
