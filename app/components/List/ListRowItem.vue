<script setup lang="ts">
// Types
import type { FloatingTarget } from '../../composables/useFloatingUIUtils'
import type { IListItem } from './types/list-item.type'
import type { IListProps } from './types/list-props.type'

// Functions
import { getListLabelParts } from './functions/get-list-label-parts'
import { isListItemSelected } from './functions/helpers/is-list-item-selected'

// Store
import { useListStore } from './stores/list.store'
import { useListCombobox } from './composables/useListCombobox'

// Components
import ListComboboxOption from './ListComboboxOption.vue'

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
  searchConfig,
  dragMeta,
  groupBy,
  itemKey,
  emits,
  getRowId,
  handleSelect,
} = useListStore()

// Utils
const { getElement } = useFloatingUIUtils()
const combobox = useListCombobox()

// Layout
let dragEndFrame = 0
let unmounting = false
const el = useTemplateRef<FloatingTarget>('el')
const isDragging = ref(false)
const moveHandleEl = useTemplateRef<ListMoveHandleExpose>('moveHandleEl')
const item = toRef(props, 'item')

// Only map normalized match offsets for rendered rows, including in virtual lists.
const { normalizeText } = useText()
const config = useRuntimeConfig()
const labelParts = computed(() => {
  const { label, _matches } = item.value

  if (!_matches?.length || typeof label !== 'string') {
    return
  }

  const normalize = searchConfig.value?.normalizeFnc ?? (config.public.transliterate
    ? (text: string) => normalizeText(transliterate(text, { returnUnmatched: true }))
    : normalizeText)

  return getListLabelParts(label, _matches, normalize)
})

const isNew = computed(() => '_isNew' in item.value)
const isAdded = computed(() => !!addedItemById.value[item.value.id])

const isSelected = computed(() => {
  return isListItemSelected({
    item: item.value,
    selection: selection.value,
    itemKey: itemKey.value,
    emptyValue: selectionConfig.value?.emptyValue,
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

  // In a combobox, its press selects (`onRowPress` covers the presses it does not report)
  if (combobox) {
    combobox.onRowPress?.(item.value)
  } else {
    handleSelect(item.value)
  }

  emits.value.itemClick(item.value)
}

// The row's own ARIA and highlight; in a combobox, the option part sets them
const ariaAttrs = computed(() => {
  if (combobox) {
    return {
      value: String(item.value.id),
      label: String(item.value.label ?? ''),
      index: (props.position ?? 1) - 1,
      disabled: isDisabled.value,
    }
  }

  return {
    'id': getRowId(props.index),
    'role': 'option',
    'aria-selected': selectionConfig.value?.enabled ? String(isSelected.value) : undefined,
    'aria-disabled': isDisabled.value || undefined,
    'aria-posinset': props.position || undefined,
    'aria-setsize': props.count || undefined,
    'data-highlighted': isHighlighted.value || undefined,
  }
})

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
    :is="combobox ? ListComboboxOption : rowComponent"
    ref="el"
    v-bind="ariaAttrs"
    :data-id="item.id"
    :data-index="index"
    :data-selected="isSelected"
    data-slot="row"
    :data-selectable="selectionConfig?.enabled || isNew || undefined"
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
    :style="{ '--level': isNew ? 1 : (groupBy.length || 1) }"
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
      v-if="!isNew"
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
      :is-new
      :is-added
    >
      <div
        data-slot="row-content"
        :class="classes.rowContent"
      >
        <span
          v-if="isNew"
          data-slot="new-icon"
          :class="classes.newIcon"
          aria-hidden="true"
        >
          <span class="i-lucide:plus size-3.5" />
        </span>

        <span
          data-slot="label"
          :class="classes.label"
        >
          <template v-if="labelParts">
            <template
              v-for="(part, partIndex) in labelParts"
              :key="partIndex"
            >
              <mark
                v-if="part.matched"
                data-slot="match"
                :class="classes.match"
              >{{ part.text }}</mark>
              <template v-else>{{ part.text }}</template>
            </template>
          </template>
          <template v-else>{{ item.label }}</template>
        </span>

        <!-- New / Added item badge -->
        <span
          v-if="isNew || isAdded"
          data-slot="caption"
          :class="classes.caption"
        >
          <span
            v-if="isAdded"
            :class="classes.captionIcon"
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
