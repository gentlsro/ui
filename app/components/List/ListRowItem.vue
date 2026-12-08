<script setup lang="ts" vapor>
// Types
import type { FloatingTarget } from '../../composables/useFloatingUIUtils'
import type { IListItem } from './types/list-item.type'
import type { IListProps } from './types/list-props.type'

// Functions
import { isListItemSelected } from './functions/helpers/is-list-item-selected'

// Store
import { useListStore } from './stores/list.store'

type ListMoveHandleExpose = {
  element: HTMLDivElement | null
}

type IProps = Pick<IListProps, 'reorderable' | 'disabledFnc' | 'moveHandleTarget' | 'moveHandleTakesSpace'> & {
  item: IListItem
  isLast: boolean

  /**
   * The row's index among the List's rows, which names the option (`aria-activedescendant`)
   */
  index: number

  /**
   * The row's place among the items, group headers left out (`aria-posinset`)
   */
  position?: number

  /**
   * The number of items (`aria-setsize`)
   */
  count?: number
}

const props = defineProps<IProps>()

// Store
const {
  classes,
  listEl,
  createDraggable,
  addedItemById,
  itemFocused,
  rowComponent,
  selection,
  selectionConfig,
  dragMeta,
  groupBy,
  itemKey,
  emits,
  getRowId,
  handleSelect,
} = useListStore()

// Utils
const { getElement } = useFloatingUIUtils()

// Layout
let dragEndFrame = 0
let unmounting = false
const el = useTemplateRef<FloatingTarget>('el')
const isDragging = ref(false)
const moveHandleEl = useTemplateRef<ListMoveHandleExpose>('moveHandleEl')
const item = toRef(props, 'item')

const isNew = computed(() => '_isNew' in item.value)
const isAdded = computed(() => !!addedItemById.value[item.value.id])

const isSelected = computed(() => {
  return isListItemSelected({
    item: item.value,
    selection: selection.value,
    itemKey: itemKey.value,
  })
})

const isDisabled = computed(() => !!props.disabledFnc?.(item.value))

const isReorderable = computed(() => {
  return typeof props.reorderable === 'function'
    ? props.reorderable(item.value.ref)
    : !!props.reorderable
})

const isHighlighted = computed(() => itemFocused.value?.id === item.value.id)
const isDragged = computed(() => dragMeta.value.sourceEl?.dataset.id === String(item.value.id))

function handleClick() {
  if (isDisabled.value || isDragging.value) {
    return
  }

  handleSelect(item.value)
  emits.value.itemClick(item.value)
}

// Root and handle are stable for the row's lifetime. Wait for the parent scroller ref.
let releaseDrag: ReturnType<typeof createDraggable> | undefined
onMounted(async () => {
  await nextTick()

  if (unmounting || isNew.value) {
    return
  }

  const row = getElement({ elRef: el.value })
  const container = listEl.value?.element
  const handle = moveHandleEl.value?.element
    ?? (row instanceof HTMLElement ? getElement({ elRef: props.moveHandleTarget, parentEl: row }) : null)

  if (!(row instanceof HTMLElement) || !(container instanceof HTMLElement) || !(handle instanceof HTMLElement)) {
    return
  }

  releaseDrag = createDraggable({
    el: row,
    containerEl: container,
    moveHandleEl: handle,
    itemId: item.value.id,
    canDrag: () => !isNew.value && !isDisabled.value && isReorderable.value,
    onDragStart: () => {
      cancelAnimationFrame(dragEndFrame)
      isDragging.value = true
    },
    onDragEnd: () => {
      if (!unmounting) {
        cancelAnimationFrame(dragEndFrame)
        dragEndFrame = requestAnimationFrame(() => isDragging.value = false)
      }
    },
  })
})

onBeforeUnmount(() => {
  unmounting = true
  cancelAnimationFrame(dragEndFrame)
  // Virtualization may remove the row while the List still owns its active drag.
  releaseDrag?.(!!dragMeta.value.isVirtualScroll)
})
</script>

<template>
  <!-- `list-row-item` is a hook (drag and drop, tests): it carries no style of its own -->
  <Component
    :is="rowComponent"
    :id="getRowId(index)"
    ref="el"
    role="option"
    :aria-selected="selectionConfig?.enabled ? String(isSelected) : undefined"
    :aria-disabled="isDisabled || undefined"
    :aria-posinset="position || undefined"
    :aria-setsize="count || undefined"
    :data-id="item.id"
    :data-index="index"
    :data-selected="isSelected"
    data-slot="row"
    :data-highlighted="isHighlighted || undefined"
    :data-selectable="selectionConfig?.enabled || undefined"
    :data-disabled="isDisabled || undefined"
    :data-checkbox="selectionConfig?.useCheckbox || undefined"
    :data-multi="selectionConfig?.multi || undefined"
    :data-reorderable="isReorderable || undefined"
    :data-dragging="isDragged || undefined"
    :data-new="isNew || undefined"
    :data-added="isAdded || undefined"
    data-cy="item-selectable"
    class="list-row-item"
    :class="classes.row"
    :style="{ '--level': groupBy.length || 1 }"
    @click="handleClick"
  >
    <ListMoveHandle
      v-if="!isNew && !moveHandleTarget"
      ref="moveHandleEl"
      :data-hidden="(!isReorderable && !moveHandleTakesSpace) || undefined"
      :data-placeholder="(!isReorderable && moveHandleTakesSpace) || undefined"
    >
      <slot name="move-handle" />
    </ListMoveHandle>

    <!-- Selection when using checkbox -->
    <slot
      name="checkbox"
      :is-disabled
    >
      <Checkbox
        v-if="selectionConfig?.useCheckbox"
        :model-value="isSelected"
        :disabled="isDisabled"
        data-slot="checkbox"
        :class="classes.checkbox"
        size="sm"
        tabindex="-1"
        aria-hidden="true"
        v-bind="selectionConfig?.checkboxProps"
      />
    </slot>

    <slot
      :is-disabled
      :is-selected
    >
      <div
        data-slot="row-content"
        :class="classes.rowContent"
      >
        <span
          data-slot="label"
          :class="classes.label"
          v-html="item._highlighted"
        />

        <!-- New item -->
        <span
          v-if="isNew || isAdded"
          data-slot="caption"
          :class="classes.caption"
        >
          <span
            :class="[classes.captionIcon, isNew ? 'i-eva:plus-fill' : 'i-gg:add']"
            aria-hidden="true"
          />

          <span>
            {{ isNew ? $t('general.newItem') : $t('general.addedItem') }}
          </span>
        </span>
      </div>
    </slot>
  </Component>
</template>
