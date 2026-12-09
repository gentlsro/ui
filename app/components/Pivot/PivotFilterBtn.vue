<script setup lang="ts" vapor generic="T extends IItem = IItem">
// Models
import type { PivotItem } from './models/pivot-item.model'

// Functions
import { hasPivotItemActiveFilters } from './functions/pivot-filter-usage'

type IProps = {
  item: PivotItem<T>
  size?: IBtnProps['size']
  showLabel?: boolean
}

const props = withDefaults(defineProps<IProps>(), {
  size: 'xs',
  showLabel: false,
})

const isMenuOpen = ref(false)
const filterMenuEl = useTemplateRef('filterMenuEl')

const isFiltered = computed(() => hasPivotItemActiveFilters(props.item))

function handleBeforeHide() {
  filterMenuEl.value?.pruneEmptyFilters?.()
}
</script>

<template>
  <MenuProxy
    v-model="isMenuOpen"
    :ui="{ base: 'h-auto max-h-2/3 w-90', content: 'gap-2' }"
    :no-arrow="false"
    no-transition
    no-uplift
    dense
    @before-hide="handleBeforeHide"
  >
    <template #trigger="{ props: triggerProps }">
      <Btn
        class="pivot-filter-btn shrink-0 overflow-hidden data-[filtered]:bg-white data-[filtered]:font-semibold data-[filtered]:text-primary dark:data-[filtered]:bg-darker"
        :data-filtered="isFiltered || undefined"
        :size
        :icon="showLabel ? undefined : 'i-ic:round-filter-alt size-4.5'"
        :aria-label="showLabel ? undefined : $t('pivot.filterField', { field: item._label })"
        :ripple="false"
        no-hover-effect
        :ui="{
          containerClass: ({ defaults }) => showLabel
            ? 'flex items-center gap-1 rounded-custom py-0.5 pr-1 pl-3'
            : 'rounded-custom p-0.5',
        }"
        v-bind="triggerProps"
      >
        <template v-if="showLabel">
          <span class="text-xs">
            {{ item._label }}
          </span>

          <div
            class="i-flowbite:chevron-right-outline rotate-90"
            aria-hidden="true"
          />
        </template>
      </Btn>
    </template>

    <PivotFilterMenu
      ref="filterMenuEl"
      :item
    />
  </MenuProxy>
</template>
