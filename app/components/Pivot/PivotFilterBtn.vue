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
const filteringEl = useTemplateRef<HTMLElement>('filteringEl')
const { focused: isFocusedWithin } = useFocusWithin(filteringEl)

const isFiltered = computed(() => hasPivotItemActiveFilters(props.item))

onKeyStroke('Enter', ev => {
  const isCtrlKey = ev.ctrlKey || ev.metaKey

  if (isCtrlKey && isFocusedWithin.value) {
    ev.stopPropagation()
    ev.preventDefault()

    $hide({ all: true, type: 'menu' })
  }
})

const btnClass = computed(() => {
  if (props.showLabel) {
    return [
      'pivot-filter-btn shrink-0 overflow-hidden rounded-custom border border-line/70 bg-surface-alt/70 font-medium text-ink transition-colors',
      'hover:border-line hover:bg-hover data-[open]:border-line data-[open]:bg-hover',
      'data-[filtered]:border-primary/40 data-[filtered]:bg-primary/10 data-[filtered]:font-semibold data-[filtered]:text-primary-ink',
      'dark:data-[filtered]:bg-primary/25',
    ]
  }

  return [
    'pivot-filter-btn shrink-0 overflow-hidden rounded-md text-subtle transition-colors',
    'hover:bg-hover hover:text-ink data-[open]:bg-hover data-[open]:text-ink',
    'data-[filtered]:bg-primary/12 data-[filtered]:text-primary-ink dark:data-[filtered]:bg-primary/25',
  ]
})

function handleBeforeHide() {
  filterMenuEl.value?.pruneEmptyFilters?.()
}
</script>

<template>
  <MenuProxy
    v-model="isMenuOpen"
    :ui="{ base: 'h-auto max-h-2/3 w-82', content: 'gap-0 p-0' }"
    :no-arrow="false"
    no-transition
    no-uplift
    dense
    @before-hide="handleBeforeHide"
  >
    <template #trigger="{ props: triggerProps }">
      <Btn
        :class="btnClass"
        :data-filtered="isFiltered || undefined"
        :data-open="isMenuOpen || undefined"
        :size
        :icon="showLabel ? undefined : 'i-lucide:list-filter size-3.5!'"
        :aria-label="showLabel ? undefined : $t('pivot.filterField', { field: item._label })"
        :ripple="false"
        no-hover-effect
        :ui="{
          containerClass: () => showLabel
            ? 'flex items-center gap-1 rounded-custom py-0.5 pr-1.5 pl-2.5'
            : 'rounded-md p-0.5',
        }"
        v-bind="triggerProps"
      >
        <template v-if="showLabel">
          <span
            v-if="isFiltered"
            class="size-1.5 shrink-0 rounded-full bg-primary"
            aria-hidden="true"
          />

          <span class="text-xs">
            {{ item._label }}
          </span>

          <div
            class="i-flowbite:chevron-down-outline size-3.5 opacity-70 transition-transform"
            :class="{ 'rotate-180': isMenuOpen }"
            aria-hidden="true"
          />
        </template>
      </Btn>
    </template>

    <div
      ref="filteringEl"
      class="contents"
    >
      <PivotFilterMenu
        ref="filterMenuEl"
        :item
      />
    </div>
  </MenuProxy>
</template>
