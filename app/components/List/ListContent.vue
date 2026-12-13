<script setup lang="ts">
// Types
import type { IListItem } from './types/list-item.type'
import type { IListProps } from './types/list-props.type'
import type { IVirtualScrollEvent } from '../VirtualScroller/types/virtual-scroll-event.type'

// Store
import { useListStore } from './stores/list.store'
import { useListKeyboard } from './composables/useListKeyboard'
import { useListCombobox } from './composables/useListCombobox'

type IProps = Pick<
  IListProps,
  | 'noHover' | 'reorderable' | 'disabledFnc' | 'scrollerConfig' | 'moveHandleTarget'
  | 'moveHandleTakesSpace' | 'dense' | 'ariaLabel' | 'ariaLabelledby'
>

const props = defineProps<IProps>()

defineEmits<{
  (e: 'change:contentSize', payload: { height: number }): void
}>()

// Constants
const FETCH_MORE_THRESHOLD = 3 // How many items from the bottom to trigger the fetch

// Layout
const {
  classes,
  listEl,
  listItems,
  listboxId,
  activeDescendantId,
  selectionConfig,
  isDragging,
  isFetchMore,
  hasMore,
  loadError,
  dragMeta,
  addedItemById,
  fetchAndSetData,
} = useListStore()

const { handleMouseEnter, handleMouseLeave } = useListKeyboard({ onSubmit: () => {} })

// In a combobox, its list part is the listbox and its options carry the highlight
const combobox = useListCombobox()

const listboxAttrs = computed(() => {
  // The combobox's input holds the focus: the list is not a Tab stop of its own
  if (combobox) {
    return { tabindex: '-1' }
  }

  return {
    'id': listboxId,
    'role': 'listbox',
    'aria-label': props.ariaLabel,
    'aria-labelledby': props.ariaLabelledby,
    'aria-multiselectable': selectionConfig.value?.multi ? 'true' : undefined,
    'aria-activedescendant': activeDescendantId.value,
  }
})

/**
 * The pointer highlights the row under it: one delegated listener on the listbox, so any `rowComponent` (even one
 * with a fragment root) and every recycled virtual row are covered without per-row listeners
 */
function handlePointerOver(ev: MouseEvent) {
  if (props.noHover || combobox) {
    return
  }

  const rowEl = (ev.target as Element).closest<HTMLElement>('[data-slot="row"]')
  const index = Number(rowEl?.dataset.index ?? -1)
  const row = listItems.value[index]

  if (row) {
    handleMouseEnter(row, index)
  } else {
    handleMouseLeave()
  }
}

// `aria-posinset` / `aria-setsize`: the virtual rows' place among the items, group headers left out
const positions = computed(() => {
  let position = 0

  return listItems.value.map(row => isGroupRow(row) ? 0 : ++position)
})

const itemCount = computed(() => positions.value.reduce((max, position) => Math.max(max, position), 0))

function handleVirtualScroll(ev: IVirtualScrollEvent) {
  if (isDragging.value) {
    return
  }

  const { visibleEndItem } = ev
  const _listItems = listItems.value ?? []
  const nearEnd = _listItems.length - visibleEndItem.index - 1 < FETCH_MORE_THRESHOLD

  // After a failed page, scrolling does not ask again: the retry in the error row does
  if (nearEnd && hasMore.value && loadError.value === undefined) {
    const lastVisibleItem = _listItems[visibleEndItem.index] as IListItem

    fetchAndSetData({ isFetchMore: true, lastVisibleItem })
  }
}

function isGroupRow(row?: IListItem | IGroupRow): row is IGroupRow {
  return !!row && 'isGroup' in row
}

function isAddedRow(row?: IListItem | IGroupRow) {
  return !!row && !!addedItemById.value[row.id]
}
</script>

<template>
  <!-- `list-content` is a hook: it carries no style of its own -->
  <ScrollArea
    v-if="listItems?.length"
    orientation="vertical"
    class="grow"
    :ui="{ scrollbar: 'group-data-[dragging]/list:invisible' }"
  >
    <template #viewport="{ bind }">
      <VirtualScroller
        v-bind="{ ...scrollerConfig, ...listboxAttrs }"
        ref="listEl"
        :bind-scroll-area="bind"
        :rows="listItems"
        data-slot="content"
        :data-dense="dense || undefined"
        class="list-content"
        :fetch-more="isFetchMore"
        :class="classes.content"
        @mouseover="handlePointerOver"
        @virtual-scroll="handleVirtualScroll"
        @change:content-size="$emit('change:contentSize', $event)"
      >
        <template #default="slotProps">
          <template v-if="slotProps.row">
            <slot
              name="item-row"
              :row="slotProps.row"
              :index="slotProps.index"
              :is-group="isGroupRow(slotProps.row)"
              :is-last="slotProps.index === listItems.length - 1"
            >
              <!-- Group -->
              <ListRowGroup
                v-if="isGroupRow(slotProps.row)"
                :item="slotProps.row"
              >
                <slot
                  name="item-group"
                  :row="slotProps.row"
                  :index="slotProps.index"
                />
              </ListRowGroup>

              <!-- Item -->
              <ListRowItem
                v-else
                :item="slotProps.row"
                :index="slotProps.index"
                :position="positions[slotProps.index] ?? 0"
                :count="itemCount"
                :reorderable
                :is-last="slotProps.index === listItems.length - 1"
                :disabled-fnc
                :move-handle-target
                :move-handle-takes-space
              >
                <template #default="{ isDisabled, isSelected, isNew }">
                  <slot
                    name="item"
                    :row="slotProps.row"
                    :index="slotProps.index"
                    :is-disabled
                    :is-selected
                    :is-new
                    :is-added="isAddedRow(slotProps.row)"
                  />
                </template>

                <template #move-handle>
                  <slot name="move-handle" />
                </template>
              </ListRowItem>
            </slot>
          </template>
        </template>

        <!-- Drop indicator -->
        <template #inner>
          <ListDropIndicator v-if="dragMeta.isVirtualScroll" />
        </template>
      </VirtualScroller>
    </template>
  </ScrollArea>
</template>
