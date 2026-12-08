<script setup lang="ts" vapor>
// Types
import type { IQueryBuilderItem, IQueryBuilderItemProps } from './types/query-builder-item-props.type'
import type { IQueryBuilderGroup } from './types/query-builder-group-props.type'

// Store
import { getQueryBuilderLevelColor, QUERY_BUILDER_HIGHLIGHT_COLOR_KEY, useQueryBuilderStore } from './query-builder.store'

defineOptions({
  inheritAttrs: false,
})

const props = withDefaults(defineProps<IQueryBuilderItemProps>(), {
  noAdd: undefined,
})

const emits = defineEmits<{
  (e: 'add:row'): void
  (e: 'delete:row', item: IQueryBuilderItem): void
}>()

// Constants
const NON_VALUE_COMPARATORS = getNonValueComparators()

// Store
const { columns, items, classes } = useQueryBuilderStore()

// Injections
const noItemOverlay = inject('noItemOverlay', ref(false))
const highlightColor = inject(QUERY_BUILDER_HIGHLIGHT_COLOR_KEY, undefined)

// Layout
const menuEl = useTemplateRef('menuEl')
// (the whole row opens the edit menu)
const rowEl = useTemplateRef<HTMLElement>('rowEl')
const itemEditEl = useTemplateRef('itemEditEl')

const {
  model: itemLocal,
  syncFromParent,
  syncToParent,
} = useRefReset(() => props.item)

const colSelected = computed(() => {
  return columns.value.find(col => col.field === props.item.field)
})

const isNonValueComparator = computed(() => {
  return NON_VALUE_COMPARATORS.includes(itemLocal.value.comparator)
})

// Root conditions are not wrapped in brackets, the table top already groups them
const isRootLevel = computed(() => props.level <= 1)

const levelColor = computed(() => getQueryBuilderLevelColor(props.level))

function handleRemoveCondition() {
  if (props.removeFnc) {
    props.removeFnc({ ...props.item, misc: { column: colSelected.value } })

    return
  }

  const idx = Number(props.item.path.split('.').pop())
  const parentPath = props.item.path.split('.').slice(0, -2).join('.')
  const parent: IQueryBuilderGroup = get(toValue(items), parentPath)
  const parentIdx = Number(parentPath.split('.').pop())
  const parentOfParent: IQueryBuilderGroup | undefined = get(
    toValue(items),
    parentPath.split('.').slice(0, -2).join('.'),
  )

  // A nested group left without conditions goes too (its own index in its parent,
  // not the condition's); the root group always stays
  if (parentOfParent && parent.children.length === 1) {
    parentOfParent.children = parentOfParent.children.toSpliced(parentIdx, 1)
  } else {
    parent.children = parent.children.toSpliced(idx, 1)
  }

  // Removing a row shifts the paths of its later siblings
  emits('delete:row', props.item)
}

async function handleSubmit() {
  const { isValid } = validation.validate()

  if (isValid) {
    menuEl.value?.hide(true)
  }
}

async function handleMenuBeforeHide() {
  const isEmptyArray = Array.isArray(itemLocal.value.value)
    && !itemLocal.value.value.length

  const isUndefinedValue = itemLocal.value.value === undefined
    && !isNonValueComparator.value

  if (
    !itemLocal.value.comparator
    || isEmptyArray
    || isUndefinedValue
  ) {
    handleRemoveCondition()
  } else {
    // Fun fact: if you don't initialize the `modifyFnc` here and use it directly,
    // it will be undefined. Why? Because fuck you, that's why.
    const modifyFnc = props.modifyFnc

    if (modifyFnc) {
      modifyFnc({ ...itemLocal.value, misc: { column: colSelected.value } })

      return
    }

    syncToParent()
  }
}

const { validation } = useArk({ name: 'QueryBuilderItemInline', scope: '_qb' })
</script>

<template>
  <li
    ref="rowEl"
    data-slot="item"
    class="qb-row qb-item"
    :class="[
      classes.inlineItem,
      !isRootLevel && isFirstChild && classes.inlineItemFirst,
    ]"
    :style="{
      '--bracketColor': levelColor,
      ...(highlightColor && { borderColor: highlightColor }),
    }"
    v-bind="$attrs"
    :data-path="item.path"
    :data-root="isRootLevel || undefined"
    :data-first="isFirstChild || undefined"
    :data-last="isLastChild || undefined"
  >
    <!-- Field -->
    <span
      data-slot="field"
      :class="classes.inlineItemField"
    >
      {{ colSelected?._label }}
    </span>

    <!-- Comparator -->
    <span
      data-slot="comparator"
      :class="classes.inlineItemComparator"
    >
      {{ $t(`comparator.${item.comparator?.replaceAll('.', '|')}`).toLocaleLowerCase() }}
    </span>

    <!-- Value -->
    <ValueFormatter
      v-if="!isNonValueComparator"
      :value="item.value"
      :data-type="colSelected?.dataType"
      :format="colSelected?.filterLabelFormat ?? colSelected?.format"
      :comparator="item.comparator"
      :source="{ type: 'component', name: 'QueryBuilderItemInline' }"
      data-slot="value"
      class="qb-item__value"
      :class="classes.inlineItemValue"
    />

    <Btn
      v-if="editable"
      size="xs"
      icon="i-lucide:x"
      class="qb-item__remove"
      :class="classes.inlineItemRemove"
      :aria-label="$t('queryBuilder.removeCondition', { field: colSelected?._label ?? item.field })"
      @click.stop.prevent="handleRemoveCondition"
      @mousedown.stop.prevent
    />

    <!-- Item edit menu -->
    <Menu
      v-if="editable"
      ref="menuEl"
      :target="rowEl"
      :reference-target="rowEl"
      :no-arrow="false"
      :no-item-overlay
      :fit="false"
      placement="bottom-start"
      class="min-w-min"
      :ui="{ content: 'p-0' }"
      @show="itemEditEl?.focusInput()"
      @before-show="syncFromParent"
      @before-hide="handleMenuBeforeHide"
    >
      <Form
        no-controls
        dense
        :focus-first-input="false"
        :prevent-submit-on-enter="false"
        :submit-confirmation="false"
        :ui="{ content: 'p-0' }"
        @submit="handleSubmit"
      >
        <!-- The popover is the container: one even inset, a slim header and no card -->
        <div
          data-slot="editor"
          class="qb-item-editor"
          :class="classes.editor"
        >
          <div
            data-slot="editor-header"
            :class="classes.editorHeader"
          >
            <span>{{ $t('queryBuilder.condition') }}</span>

            <span :class="classes.editorHint">
              <kbd :class="classes.editorKbd">↵</kbd> {{ $t('general.apply') }}
            </span>
          </div>

          <QueryBuilderItem
            ref="itemEditEl"
            :item="itemLocal"
            :level
            :parent
            :editable
            no-draggable
            no-remove
            embedded
            class="qb-item-editor__item"
            @update:comparator="menuEl?.recomputePosition()"
          />
        </div>
      </Form>
    </Menu>
  </li>

  <!-- Add -->
  <Btn
    v-if="isLastChild && !noAdd && editable"
    size="xs"
    preset="ADD"
    :aria-label="$t('queryBuilder.addCondition')"
    data-slot="close-bracket"
    class="close-bracket"
    :class="isRootLevel ? classes.inlineCloseBracketRoot : classes.inlineCloseBracket"
    :style="{ '--bracketColor': levelColor, 'color': isRootLevel ? undefined : levelColor }"
    :data-root="isRootLevel || undefined"
    @click="$emit('add:row')"
  />

  <!-- Close bracket (When no add buttom is present) -->
  <div
    v-else-if="isLastChild"
    data-slot="close-bracket"
    class="close-bracket"
    :class="isRootLevel ? classes.inlineCloseBracketRoot : classes.inlineCloseBracket"
    :style="{ '--bracketColor': levelColor }"
    :data-root="isRootLevel || undefined"
    aria-hidden="true"
  >
    &ZeroWidthSpace;
  </div>
</template>
