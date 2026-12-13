<script setup lang="ts">
// Types
import type { IListProps } from './types/list-props.type'

// Store
import { useListStore } from './stores/list.store'

type IProps = Pick<IListProps, 'search' | 'searchConfig' | 'dense'>

const props = defineProps<IProps>()

defineSlots<{
  default: (props: { search?: string, isLoading?: boolean, items: IItem[] }) => any
  left: () => any
  right: () => any
  below: () => (props: { search?: string, isLoading: boolean, items: IItem[] }) => any
}>()

// Store
const {
  classes,
  searchEl,
  isLoading,
  loaderSlot,
  items,
  addItemArk,
  listboxId,
  activeDescendantId,
  resultCount,
} = useListStore()

// Layout
const search = defineModel<string>('search')

// The search input is a combobox over the always-open listbox: the highlighted option is its active descendant
const inputProps = computed(() => {
  return {
    ...props.searchConfig?.inputProps?.inputProps,
    'role': 'combobox',
    'aria-expanded': 'true',
    'aria-autocomplete': 'list',
    'aria-controls': listboxId,
    'aria-activedescendant': activeDescendantId.value,
  }
})
</script>

<template>
  <!-- `list-search__container` is a hook (a Selector menu opening above moves it last): no style of its own -->
  <div
    data-slot="search"
    class="list-search__container"
    :class="classes.search"
  >
    <slot
      :search
      :is-loading
      :items
    >
      <div class="flex items-center">
        <slot name="left" />

        <SearchInput
          ref="searchEl"
          v-model="search"
          class="grow"
          :loading="loaderSlot === 'search'"
          autofocus
          v-bind="searchConfig?.inputProps"
          :input-props
          :validation="addItemArk.getMeta('search')"
          data-cy="list-search"
        >
          <template
            v-if="resultCount"
            #append
          >
            <span
              data-slot="count"
              :class="classes.count"
              role="status"
            >
              {{ dense ? `${resultCount.shown}/${resultCount.total}` : $t('list.resultCount', resultCount) }}
            </span>
          </template>
        </SearchInput>

        <Btn
          size="sm"
          icon="i-lucide:x size-6!"
          :aria-label="$t('general.close')"
          class="list-search__close ml-1 hidden text-danger-ink"
          @click="$hide()"
        />

        <slot name="right" />
      </div>
    </slot>

    <slot
      name="below"
      :search
      :is-loading
      :items
    />
  </div>
</template>

<style>
/* On a touch screen in a dialog (a Selector's menu on a phone), a close button replaces the search input's append */
@media (pointer: coarse) {
  .dialog [data-slot='search'] [data-slot='input-wrapper'] [data-slot='append'] {
    display: none;
  }

  .dialog [data-slot='search'] .list-search__close {
    display: flex;
  }
}
</style>
