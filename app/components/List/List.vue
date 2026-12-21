<script setup lang="ts">
// Types
import type { IListItem } from './types/list-item.type'
import type { IListEmits } from './types/list-emits.type'
import type { IListSlots } from './types/list-slots.type'
import type { IListProps } from './types/list-props.type'
import type { IListItemToAdd } from './types/list-item-to-add.type'

// Functions
import { listGetExposed } from './functions/list-get-exposed'
import { useListKeyboard } from './composables/useListKeyboard'
import { useListCombobox } from './composables/useListCombobox'
import { getListItemKey } from './functions/helpers/get-list-item-key'
import { getListSelectedValues } from './functions/helpers/get-list-selected-values'

// Store
import { LIST_ID_KEY, useListStore } from './stores/list.store'

const props = withDefaults(defineProps<IListProps>(), {
  ...getComponentProps('list'),
  listId: () => useId(),
})

const emits = defineEmits<IListEmits>()
defineSlots<IListSlots>()

// Init
const uuid = generateUUID()
provideLocal(LIST_ID_KEY, uuid)

// Store
// Inside a combobox (a Selector's menu), it reads the rows and the selection from the store
const combobox = useListCombobox()
const listStore = useListStore({ listProps: props, loadedSearch: combobox?.loadedSearch })
const {
  mergedProps,
  classes,
  isLoading,
  listEl,
  search,
  searchError,
  loadError,
  retryLoad,
  selectionConfig,
  selection,
  isFirstFetch,
  hasOutdatedItems,
  isDragging,
  containerEl,
  items: storeItems,
  listItems,
  itemFocusedIdx,
  isFocusedWithin,
  emits: storeEmits,
} = listStore

if (combobox) {
  combobox.store.value = listStore
  onScopeDispose(() => {
    if (combobox.store.value === listStore) {
      combobox.store.value = undefined
    }
  })
}

// Set emits
storeEmits.value = {
  select: (item: IListItem) => emits('select:item', item),
  unselect: (item: IListItem) => emits('unselect:item', item),
  add: (item: IListItemToAdd) => emits('add:item', item),
  remove: (item: IListItemToAdd) => emits('remove:item', item),
  itemClick: (row: IListItem) => emits('click:item', row),
  groupClick: (row: IGroupRow) => emits('click:group', row),
  itemMoved: (item, items) => emits('move:item', { item, items }),
  fetchData: payload => emits('fetch:data', payload),
}

// Layout
const items = defineModel<IItem[]>('items') as Ref<IItem[]>

const isSearchInputVisible = computed(() => {
  if (props.noFilter && !mergedProps.value.loadData?.fnc) {
    return false
  }

  return mergedProps.value.searchConfig?.enabled && !mergedProps.value.searchConfig?.hidden
})

// Sync with store
syncRef(items, storeItems, { direction: 'both', immediate: false })

// Keyboard: the keys pressed anywhere in the List (search input, listbox) move and select the highlighted row
const { handleKey } = useListKeyboard({ onSubmit: () => emits('submit') })

whenever(() => !isFocusedWithin.value, () => itemFocusedIdx.value = -1)

// Initial load data
const isImmediate = hasOutdatedItems
  || (mergedProps.value.loadData?.immediate !== false && (!props.items || !props.items.length))

// We load data immediately if required
if (mergedProps.value.loadData?.fnc && isImmediate) {
  listStore.fetchAndSetData()
    .then(() => isFirstFetch.value = false)
} else {
  isFirstFetch.value = false
}

// We want to scroll to the selected item when the list is mounted, only when it is out of view: scrolling a visible
// row to the top would hide the group heading above it
onMounted(() => {
  const _selection = getListSelectedValues(selection.value, selectionConfig.value?.emptyValue)

  if (_selection.length === 1) {
    focusTask.schedule(_selection[0])
  }
})
const focusTask = useRafTask((selected: unknown) => {
  if (containerEl.value?.isConnected && !search.value) {
    const itemKey = getListItemKey(selected, props.itemKey)
    const itemIdx = listItems.value?.findIndex(item => item.id === itemKey)
    itemFocusedIdx.value = itemIdx

    listEl.value?.scrollTo(itemIdx, { align: 'auto' })
  }
})

watch(searchError, error => {
  if (error !== undefined) {
    emits('error:search', error)
  }
})

watch(loadError, error => {
  if (error !== undefined) {
    emits('error:load', error)
  }
})

defineExpose(listGetExposed(() => emits('submit')))
</script>

<template>
  <!-- `list` is a hook: it carries no style of its own -->
  <div
    ref="containerEl"
    data-slot="list"
    :data-dense="dense || undefined"
    :data-dragging="isDragging || undefined"
    class="list"
    :class="classes.base"
    @keydown="handleKey"
    @mouseleave="itemFocusedIdx = -1"
  >
    <!-- Search -->
    <slot
      name="search"
      :ui="mergedProps.ui"
      :search-config="mergedProps.searchConfig"
    >
      <ListSearch
        v-if="isSearchInputVisible"
        v-model:search="search"
        :dense
        :search-config="mergedProps.searchConfig"
      >
        <template #right>
          <slot name="search-right" />
        </template>
      </ListSearch>
    </slot>

    <!-- Above -->
    <slot
      name="above"
      :list-items
      :items
    />

    <!-- Content -->
    <slot
      name="content"
      :scroller-config="mergedProps.scrollerConfig"
    >
      <ListContent
        :no-hover
        :reorderable
        :disabled-fnc
        :scroller-config="mergedProps.scrollerConfig"
        :move-handle-target
        :move-handle-takes-space
        :aria-label
        :aria-labelledby
        @change:content-size="$emit('change:contentSize', $event)"
      >
        <template #item="itemData">
          <slot
            name="item"
            v-bind="itemData"
          />
        </template>

        <template #item-group="itemData">
          <slot
            name="item-group"
            v-bind="itemData"
          />
        </template>

        <template #move-handle>
          <slot name="move-handle" />
        </template>
      </ListContent>
    </slot>

    <!-- No data -->
    <slot
      v-if="!isLoading && !listItems?.length && searchError === undefined && loadError === undefined"
      name="noData"
    >
      <ListNoData
        @change:content-size="$emit('change:contentSize', $event)"
      />
    </slot>

    <slot
      v-if="searchError !== undefined"
      name="search-error"
      :error="searchError"
    >
      <Banner
        role="alert"
        variant="error"
        :label="$t('general.errorOccured')"
      />
    </slot>

    <!-- A failed `loadData.fnc`: in place of the rows when there are none, else below them -->
    <slot
      v-if="loadError !== undefined && !isLoading"
      name="load-error"
      :error="loadError"
      :retry="retryLoad"
    >
      <ListLoadError />
    </slot>

    <!-- Loading -->
    <slot name="loading">
      <ListLoading />
    </slot>

    <slot
      name="below"
      :list-items
      :items
    />
  </div>
</template>
