<script setup lang="ts" vapor>
import type { PopupPlacement } from '../../composables/usePopupPosition'

// Types
import type { IListProps } from '../List/types/list-props.type'
import type { ISelectorProps } from './types/selector-props.type'
import type { ISelectorEmits } from './types/selector-emits.type'

// Functions
import { cn } from '../../theme/tv'
import { getElementSize } from '#layers/utilities/app/functions/get-element-size'

// Store
import { useSelectorStore } from './stores/selector.store'

type IProps = Pick<
  ISelectorProps,
  | 'listProps' | 'menuProps' | 'label' | 'noMenuMatchWidth' | 'optionKey'
  | 'optionLabel' | 'emitKey' | 'noFilter' | 'noSort' | 'clearable' | 'multi'
  | 'loadData' | 'clearOptionsOnMenuHide' | 'noSearch'
>
& {
  referenceEl?: any
  placement: PopupPlacement
  emits: ISelectorEmits

  /**
   * The List's id: its listbox is `${listId}-listbox`, which the Selector's control names in `aria-controls`
   */
  listId: string
}

const props = defineProps<IProps>()

// Store
const {
  model,
  menuEl,
  addedItems,
  isPickerActive,
  search,
  options,
  isLoading,
} = useSelectorStore()

// Layout
const contentHeight = ref()
const listEl = useTemplateRef('listEl')
const placement = defineModel<PopupPlacement>('placement')

const isPlacedAbove = computed(() => !!placement.value?.startsWith('top'))

const listProps = computed(() => {
  const own = props.listProps ?? {}

  return {
    ...own,
    ...(props.emitKey ? { selectionConfig: { emitKey: true } } : {}),
    ...(props.noFilter ? { searchConfig: { enabled: false } } : {}),
    ...(props.noSort ? { sortingConfig: { enabled: false } } : {}),
    // The rows keep a gap on the side away from the field
    ui: { ...own.ui, content: cn(isPlacedAbove.value ? 'pt-2' : 'pb-2', own.ui?.content) },
  } as IListProps
})

// `is-menu-width-matched` is a hook: Menu squares the menu's edge that meets the field
const menuClass = computed(() => {
  return {
    'is-menu-width-matched': !props.noMenuMatchWidth,
  }
})

const menuStyle = computed(() => {
  return { '--floatingHeight': `${Math.ceil(contentHeight.value)}px` }
})

function handleItemSelection(item: any) {
  if (!props.multi) {
    $hide()
  }

  props.emits('select:item', item)
}

function handleHeightChange(height: number) {
  const listDom = listEl.value?.element
  const contentDom = listDom?.querySelector<HTMLElement>('[data-slot="content"]')
  // The scroller reports its inner content size without the viewport padding.
  const contentPadding = contentDom ? getElementSize(contentDom).padding.vertical : 0
  const nonContentEls = Array.from(listDom?.children ?? [])
    .filter(el => el !== contentDom) as HTMLElement[]

  const nonContentHeight = nonContentEls.reduce((agg, el) => {
    const { total } = getElementSize(el)

    return agg + total.height
  }, 0)

  contentHeight.value = Math.ceil(height
    + contentPadding
    + nonContentHeight
    + 3) // It should technically be 2 (because of border top and bottom), but somehow that creates an overflow...
}

function handleHide() {
  if (props.clearOptionsOnMenuHide && props.loadData?.fnc) {
    options.value = []
  }
}

watchThrottled(contentHeight, () => {
  menuEl.value?.recomputePosition()
}, { throttle: 25, leading: true, trailing: true })

// Without the search, the listbox takes the focus, for its keyboard and typeahead
const { start: focusList } = useTimeoutFn(() => {
  if (!isPickerActive.value) {
    return
  }

  listEl.value?.element?.querySelector<HTMLElement>('[role="listbox"]')?.focus()
}, 0, { immediate: false })

whenever(isPickerActive, () => {
  if (props.noSearch) {
    focusList()
  }
})
</script>

<template>
  <MenuProxy
    ref="menuEl"
    v-bind="menuProps"
    v-model="isPickerActive"
    v-model:placement="placement"
    tabindex="-1"
    max-height="var(--selector-menu-max-height)"
    :reference-target="menuProps?.referenceTarget ?? referenceEl"
    class="selector-menu"
    :class="menuClass"
    :style="menuStyle"
    data-onboarding="selector-menu"
    data-cy="drop-down-list"
    @hide="handleHide"
  >
    <List
      ref="listEl"
      v-bind="listProps"
      v-model:selection="model"
      v-model:search="search"
      v-model:added-items="addedItems"
      v-model:items="options"
      :list-id
      :aria-label="typeof label === 'string' ? label : undefined"
      :loading="isLoading"
      :load-data
      :item-key="optionKey"
      :item-label="optionLabel"
      :search-config="{ ...listProps.searchConfig, enabled: !noSearch }"
      :selection-config="{ ...listProps.selectionConfig, enabled: true, emitKey, multi }"
      :no-filter
      :no-sort
      :clearable
      @change:content-size="handleHeightChange($event.height)"
      @select:item="handleItemSelection"
      @unselect:item="emits('unselect:item', $event)"
      @add:item="emits('add:item', $event)"
      @remove:item="emits('remove:item', $event)"
    >
      <!-- Above -->
      <template #above>
        <slot name="above" />
      </template>

      <!-- Search -->
      <template #search>
        <!-- Above the field, the search sits next to it, at the bottom -->
        <ListSearch
          v-if="!noSearch"
          v-model:search="search"
          :search-config="listProps.searchConfig"
          :class="{ 'order-last': isPlacedAbove }"
        />
      </template>

      <!-- Content -->
      <template #content="{ scrollerConfig }">
        <ListContent
          :scroller-config
          :disabled-fnc="listProps.disabledFnc"
          :no-hover="listProps.noHover"
          :dense="listProps.dense"
          :aria-label="typeof label === 'string' ? label : undefined"
          @change:content-size="handleHeightChange($event.height)"
        >
          <template #item="{ row, index, isAdded }">
            <slot
              name="option"
              :item="row"
              :index
              :is-added
            />
          </template>

          <template #item-group="{ row, index }">
            <slot
              name="option-group"
              :item="row"
              :index
            />
          </template>
        </ListContent>
      </template>

      <!-- Below -->
      <template #below>
        <slot name="below" />
      </template>
    </List>
  </MenuProxy>
</template>

<style lang="scss">
.selector-menu {
  --selector-menu-max-height: min(50dvh, calc(var(--visual-viewport-height, 100dvh) - 1rem));

  // Floating UI writes an inline pixel max-height from `window.innerHeight`.
  // Keep the CSS viewport/keyboard value in charge of the visible cap.
  max-height: var(--selector-menu-max-height) !important;
  overscroll-behavior: contain;
}

@media (max-width: 639px) {
  .selector-menu {
    --selector-menu-max-height: min(70dvh, calc(var(--visual-viewport-height, 100dvh) - 1rem));
  }
}
</style>
